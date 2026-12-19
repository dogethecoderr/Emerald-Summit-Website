import { Navigate } from 'react-router-dom';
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
 * tab. Signed out, it is public: the same disciplines, tracks and calendar in
 * the landing page's navbar and footer, and "Add to my day" asks them to sign up.
 */
export default function VersesPage() {
  const { session, loadingProfile } = useAuth();
  const { ready, redirect } = useRequireProfile();
  usePageMeta({
    title: 'Disciplines | Emerald Summit 2027',
    description: 'Every track at Emerald Summit 2027, in its discipline or by time of day.',
    path: '/disciplines',
  });

  if (!loadingProfile && session == null) return <PublicDisciplines />;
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
