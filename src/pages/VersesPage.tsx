import { useState } from 'react';
import { Navigate, useSearchParams } from 'react-router-dom';
import { ToLandingDisciplines } from '../landing/shortLinks';
import AppShell from '../components/AppShell';
import PageHeader from '../components/PageHeader';
import LandingNav from '../components/LandingNav';
import LandingFooter from '../components/LandingFooter';
import DisciplinesExplorer from '../components/verse/DisciplinesExplorer';
import { useAuth } from '../context/AuthContext';
import { useRequireProfile } from '../hooks/useRequireProfile';
import { usePageMeta } from '../lib/pageMeta';
import { Skeleton } from '@/components/ui/skeleton';
import '../landing/landing.css';

/**
 * The Disciplines tab. Signed in, it sits in the app's shell like every other
 * tab. Signed out, /disciplines opens the landing page's Disciplines section;
 * a link to one discipline (?verse=…) stays here, in the landing page's navbar
 * and footer, and "Add to my day" asks them to sign up.
 */
export default function VersesPage() {
  const { session, loadingProfile } = useAuth();
  const { ready, redirect } = useRequireProfile();
  const [params] = useSearchParams();
  // As it was opened: closing a discipline drops ?verse=, and shouldn't move the visitor to another page.
  const [toDiscipline] = useState(() => params.has('verse'));
  usePageMeta({
    title: 'Disciplines | Emerald Summit 2027',
    description: 'Every track at Emerald Summit 2027, in its discipline or by time of day.',
    path: '/disciplines',
  });

  if (!loadingProfile && session == null) {
    if (toDiscipline) return <PublicDisciplines />;
    return <ToLandingDisciplines view={params.get('view') === 'calendar' ? 'calendar' : 'disciplines'} />;
  }
  if (redirect) return <Navigate to={redirect} replace />;
  if (!ready) {
    return (
      <div className="mx-auto max-w-3xl space-y-4 px-6 py-16">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-96 w-full rounded-2xl" />
      </div>
    );
  }

  return (
    <AppShell>
      <DisciplinesExplorer
        header={({ sub, toggle }) => (
          <PageHeader label="Emerald Summit 2027" title="Disciplines" sub={sub} actions={toggle} />
        )}
      />
    </AppShell>
  );
}

function PublicDisciplines() {
  return (
    <div className="lp lp-page">
      <LandingNav />
      <main id="main" className="mx-auto w-full max-w-[1400px] px-4 pb-16 pt-10 sm:px-6 lg:px-8">
        <DisciplinesExplorer
          header={({ sub, toggle }) => (
            <PageHeader label="Emerald Summit 2027" title="Disciplines" sub={sub} actions={toggle} />
          )}
        />
      </main>
      <LandingFooter />
    </div>
  );
}
