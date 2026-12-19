import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import './index.css';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider } from './context/AuthContext';
import { ScheduleProvider } from './context/ScheduleContext';
import { AnnouncementsProvider } from './context/AnnouncementsContext';
import { NotificationsProvider } from './context/NotificationsContext';
import { Toaster } from '@/components/ui/sonner';
import App from './App';
import RootErrorBoundary from './components/RootErrorBoundary';
import ReturnAfterSignUp from './components/ReturnAfterSignUp';
import { loadSummitContent } from './services/summitContent';
import { installDiagnostics } from './lib/diagnostics';
import { installStaleBuildReload } from './lib/staleBuild';

// Start recording recent pages, errors and failed requests for bug reports.
installDiagnostics();

// After a deploy, a page file this tab doesn't have any more reloads into the
// new build instead of leaving a blank screen (src/lib/staleBuild.ts).
installStaleBuildReload();

// Tracks and sessions come from the database when it's reachable; until then
// (or without it) the bundled lists in src/models show.
void loadSummitContent();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* A crash outside a page (a provider, the router) shows Reload instead of a blank screen. */}
    <RootErrorBoundary>
    <BrowserRouter
      basename={import.meta.env.BASE_URL.replace(/\/$/, '')}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <ThemeProvider>
      <AuthProvider>
        <ScheduleProvider>
          <NotificationsProvider>
            <AnnouncementsProvider>
              <App />
              {/* Back to the track a signed-out visitor tried to add, once they have signed up. */}
              <ReturnAfterSignUp />
              <Toaster position="bottom-center" />
            </AnnouncementsProvider>
          </NotificationsProvider>
        </ScheduleProvider>
      </AuthProvider>
      </ThemeProvider>
    </BrowserRouter>
    </RootErrorBoundary>
  </StrictMode>,
);
