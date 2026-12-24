// Where the Unsubscribe link in a Summit email goes. Nobody has to sign in:
// the link carries a signature for that account (app repo,
// supabase/functions/email-unsubscribe). It asks before changing anything,
// because mail scanners open links on their own. It turns off the same
// Email updates switch as Profile.
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { useAuth } from '../context/AuthContext';
import { usePageMeta } from '../lib/pageMeta';
import { SUPPORT_EMAIL } from '../models/roles';
import { unsubscribeFromEmail } from '../services/emailUpdates';

type Stage = 'ask' | 'saving' | 'done' | 'failed' | 'bad-link';

const TITLES: Record<Stage, string> = {
  ask: 'Unsubscribe from general emails?',
  saving: 'Unsubscribe from general emails?',
  failed: 'Unsubscribe from general emails?',
  done: "You're unsubscribed",
  'bad-link': "This link doesn't work",
};

export default function UnsubscribePage() {
  const [params] = useSearchParams();
  const u = params.get('u') ?? '';
  const t = params.get('t') ?? '';
  const { session, refreshProfile } = useAuth();
  const [stage, setStage] = useState<Stage>(u && t ? 'ask' : 'bad-link');
  usePageMeta({
    title: 'Unsubscribe | Emerald Summit 2027',
    description: 'Stop getting email updates from Emerald Summit 2027.',
    path: '/unsubscribe',
  });

  const unsubscribe = async () => {
    setStage('saving');
    const result = await unsubscribeFromEmail(u, t);
    setStage(result);
    // Signed in here, the switch in Profile should show it right away.
    if (result === 'done' && session != null) void refreshProfile();
  };

  return (
    <main id="main" className="flex min-h-svh items-center justify-center bg-background px-6 py-16">
      <div className="w-full max-w-md rounded-2xl border border-border/70 bg-card p-6 sm:p-8" aria-live="polite">
        <p className="text-sm font-semibold text-primary">Emerald Summit &rsquo;27</p>
        <h1 className="mt-2 font-display text-2xl font-bold tracking-tight">{TITLES[stage]}</h1>
        {stage === 'done' && (
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            To get them again, sign in and turn on Email updates in your Profile.
          </p>
        )}
        {stage === 'bad-link' && (
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            Sign in and turn off Email updates in your Profile, or email{' '}
            <a className="font-medium text-primary underline" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.
          </p>
        )}
        {(stage === 'ask' || stage === 'saving' || stage === 'failed') && (
          <>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              You&rsquo;ll stop getting general emails sent to everyone. Summit announcements and emails about your account, your tracks and your schedule will still arrive.
            </p>
            {stage === 'failed' && (
              <p role="alert" className="mt-3 text-sm font-medium text-red-600 dark:text-red-400">That didn&rsquo;t save. Try again.</p>
            )}
            <Button className="mt-5 w-full" disabled={stage === 'saving'} onClick={() => void unsubscribe()}>
              {stage === 'saving' ? 'Saving…' : 'Unsubscribe'}
            </Button>
          </>
        )}
        <Link to="/" className="mt-5 inline-block text-sm font-medium text-muted-foreground underline hover:text-foreground">
          Go to the Summit website
        </Link>
      </div>
    </main>
  );
}
