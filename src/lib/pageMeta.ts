import { useEffect } from 'react';

const SITE_URL = 'https://emerald-summit.vercel.app';
/** The picture link previews show (1200x630). Its date is drawn in: remake it if the Summit moves. */
export const SHARE_IMAGE = `${SITE_URL}/share.jpg`;

function upsertMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertLink(rel: string, href: string) {
  let el = document.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', rel);
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

/**
 * Sets this route's title, description, canonical and OG/Twitter tags.
 * `path` is the route's path (e.g. "/lineup") used to build the canonical
 * and og:url; every public route needs its own so crawlers and link
 * previews (which don't all run the prerendered JS) see distinct pages
 * instead of one shared "Emerald Summit" title everywhere.
 * `image` swaps the shared link-preview picture for the page's own (1200x630).
 */
export function usePageMeta(opts: { title: string; description: string; path: string; image?: { path: string; alt: string } }) {
  const { title, description, path } = opts;
  const image = opts.image ? `${SITE_URL}${opts.image.path}` : SHARE_IMAGE;
  const imageAlt = opts.image?.alt ?? 'Emerald Summit ’27, Saturday, January 23, 2027, at Emerald High School in Dublin, CA';
  useEffect(() => {
    const url = `${SITE_URL}${path}`;
    document.title = title;
    upsertMeta('name', 'description', description);
    upsertLink('canonical', url);
    upsertMeta('property', 'og:title', title);
    upsertMeta('property', 'og:description', description);
    upsertMeta('property', 'og:url', url);
    upsertMeta('property', 'og:type', 'website');
    upsertMeta('property', 'og:image', image);
    upsertMeta('property', 'og:image:width', '1200');
    upsertMeta('property', 'og:image:height', '630');
    upsertMeta('property', 'og:image:alt', imageAlt);
    upsertMeta('name', 'twitter:card', 'summary_large_image');
    upsertMeta('name', 'twitter:title', title);
    upsertMeta('name', 'twitter:description', description);
  }, [title, description, path, image, imageAlt]);
}

/** Injects one or more JSON-LD blocks into <head>, replacing any from a previous page. */
export function useJsonLd(blocks: Record<string, unknown>[]) {
  const json = JSON.stringify(blocks.length === 1 ? blocks[0] : blocks);
  useEffect(() => {
    document.querySelectorAll('script[data-page-jsonld]').forEach((el) => el.remove());
    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.dataset.pageJsonld = 'true';
    script.textContent = json;
    document.head.appendChild(script);
    return () => script.remove();
  }, [json]);
}
