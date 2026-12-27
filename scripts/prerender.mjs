/**
 * Pre-renders the site's public routes to static HTML after `vite build`, so
 * crawlers and link-unfurlers that don't execute JavaScript see real content
 * instead of the bare `<div id="root">` shell (see README "SEO" notes).
 *
 * Runs a headless Chromium (Playwright, already a devDependency) against the
 * built `dist/` output via Vite's own preview server, with
 * `prefers-reduced-motion: reduce` emulated so the landing page's ~6-8s
 * hyperspace intro is skipped (src/components/introSession.ts) and content
 * renders immediately. The original `<script type="module" src="/assets/...">`
 * tag is left in the output, so the SPA still hydrates and takes over exactly
 * as before once the client bundle loads.
 *
 * `/` is written back to dist/index.html (the file Vercel already serves at
 * the root). The lineup pages and `/login` are written to sibling `.html` files
 * (dist/lineup.html, dist/login.html…) because the SPA catch-all rewrite in
 * vercel.json would otherwise serve dist/index.html for every path; see the
 * explicit rewrites added there for those routes.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { preview } from 'vite';
import { chromium } from 'playwright';

const ROUTES = [
  { path: '/', out: 'index.html', wait: 'text=Get started' },
  { path: '/lineup', out: 'lineup.html', wait: '#sponsors-title' },
  { path: '/keynote', out: 'lineup-keynote.html', wait: '#keynote-title' },
  { path: '/lineup/team', out: 'lineup-team.html', wait: '#team-title' },
  { path: '/app', out: 'app.html', wait: '#app-title' },
  { path: '/login', out: 'login.html', wait: 'text=Welcome to the Summit' },
  { path: '/privacy', out: 'privacy.html', wait: '#contact-title' },
];

// The untouched SPA shell, written to any route that didn't prerender: vercel.json
// rewrites the lineup pages and /login to their .html files, so those must always exist.
const SHELL = readFileSync(path.resolve('dist', 'index.html'), 'utf8');
const written = new Set();

async function main() {
  const server = await preview({ preview: { port: 4322, strictPort: true } });
  const base = server.resolvedUrls.local[0].replace(/\/$/, '');

  // Vercel's build machine has no Chromium of its own, so it uses the
  // serverless-packaged one (Linux-only); local builds use Playwright's.
  const browser = process.env.VERCEL
    ? await (async () => {
        const { default: lambdaChromium } = await import('@sparticuz/chromium');
        return chromium.launch({ args: lambdaChromium.args, executablePath: await lambdaChromium.executablePath() });
      })()
    : await chromium.launch();
  const context = await browser.newContext({ reducedMotion: 'reduce' });

  for (const route of ROUTES) {
    const page = await context.newPage();
    await page.goto(`${base}${route.path}`, { waitUntil: 'networkidle' });
    try {
      await page.waitForSelector(route.wait, { timeout: 5000 });
    } catch {
      console.warn(`  [prerender] "${route.wait}" not found on ${route.path} — writing what rendered anyway`);
    }
    // HairlineFigure (src/landing/HairlineFigure.tsx) injects its kernel/figure
    // <script> tags at runtime via its own load-order bookkeeping (a global
    // `window.hairline` resolver set right before each script loads). Baking
    // those tags into static HTML as literal <script> elements breaks that
    // bookkeeping on a fresh page load ("hairline is not defined") — strip
    // them so only the real hydration bundle script remains; the component's
    // own effect re-adds them correctly once React mounts.
    await page.evaluate(() => {
      document.querySelectorAll('script[src^="/hairline/"]').forEach((el) => el.remove());
    });
    const html = await page.content();
    const words = html.replace(/<[^>]+>/g, ' ').trim().split(/\s+/).length;
    console.log(`  prerendered ${route.path} -> dist/${route.out} (${words} words)`);
    const outPath = path.resolve('dist', route.out);
    mkdirSync(path.dirname(outPath), { recursive: true });
    writeFileSync(outPath, `<!doctype html>\n${html}`);
    written.add(route.out);
    await page.close();
  }

  await context.close();
  await browser.close();
  await server.httpServer.close();
}

// A prerender failure (e.g. no Chromium on the build machine) must not block the
// deploy: ship the plain SPA for the routes that didn't render, and say so loudly.
main()
  .catch((e) => {
    console.warn('\n  [prerender] FAILED — deploying without prerendered HTML for some routes:\n', e?.message ?? e);
    for (const route of ROUTES) {
      if (!written.has(route.out)) writeFileSync(path.resolve('dist', route.out), SHELL);
    }
  })
  .finally(() => process.exit(0));
