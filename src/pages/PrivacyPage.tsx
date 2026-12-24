import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import LandingNav from '../components/LandingNav';
import LandingFooter from '../components/LandingFooter';
import { usePageMeta } from '../lib/pageMeta';
import { PRIVACY_DRAFT, PRIVACY_PATH, PRIVACY_SECTIONS, PRIVACY_UPDATED } from '../models/privacy';
import '../landing/landing.css';

/** /privacy: the policy for the website and the app (src/models/privacy.ts). */
export default function PrivacyPage() {
  const { hash } = useLocation();
  usePageMeta({
    title: 'Privacy Policy | Emerald Summit 2027',
    description: 'What the Emerald Summit website and app collect, who can see it, and how to delete your account.',
    path: PRIVACY_PATH,
  });
  useEffect(() => {
    if (!PRIVACY_DRAFT) return;
    const tag = document.createElement('meta');
    tag.name = 'robots';
    tag.content = 'noindex, nofollow';
    document.head.appendChild(tag);
    return () => tag.remove();
  }, []);
  // Google Play links straight to #delete; the page loads after the browser has looked for it.
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'start', behavior: 'instant' });
  }, [hash]);

  return (
    <div className="lp lp-page">
      <LandingNav />
      <main id="main" className="mx-auto w-full max-w-3xl px-6 pb-24 pt-12 sm:pt-16">
        {PRIVACY_DRAFT && (
          <p role="note" className="mb-10 rounded-2xl border border-amber-500/60 bg-amber-500/10 p-5 text-[15px] leading-relaxed">
            <strong>Draft, not in effect.</strong> EAF hasn’t approved this yet. The highlighted notes are for EAF to answer first.
          </p>
        )}
        <h1 className="font-display text-4xl font-extrabold tracking-tight sm:text-5xl">Privacy Policy</h1>
        <p className="mt-4 text-[15px] opacity-75">Emerald Summit website and app. {PRIVACY_DRAFT ? 'Drafted' : 'Last updated'} {PRIVACY_UPDATED}.</p>
        {PRIVACY_SECTIONS.map((s) => (
          <section key={s.id} id={s.id} aria-labelledby={`${s.id}-title`} className="scroll-mt-28 pt-12">
            <h2 id={`${s.id}-title`} className="font-display text-2xl font-bold tracking-tight">{s.title}</h2>
            {s.intro && <p className="mt-4 text-[17px] leading-relaxed">{s.intro}</p>}
            {s.points.map((p) => (
              <div key={p.text} className="mt-4 text-[17px] leading-relaxed">
                <p>{p.lead && <strong>{p.lead}. </strong>}{p.text}{p.href && <> <a className="underline underline-offset-4" href={p.href} target="_blank" rel="noopener noreferrer">{p.lead}’s privacy policy</a></>}</p>
                {PRIVACY_DRAFT && p.confirm && (
                  <p className="mt-2 rounded-lg bg-amber-500/15 px-4 py-2.5 text-[15px]"><strong>EAF to confirm:</strong> {p.confirm}</p>
                )}
              </div>
            ))}
          </section>
        ))}
      </main>
      <LandingFooter />
    </div>
  );
}
