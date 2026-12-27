import { Navigate, Route, Routes, useParams } from 'react-router-dom';
import ScrollToTop from './components/ScrollToTop';
import AppTopBanner from './components/AppTopBanner';
import GetTheAppBanner from './components/GetTheAppBanner';
import PageRouteBoundary from './components/PageRouteBoundary';
import Summit27IntroHost from './components/Summit27Intro';
import { ToLandingDisciplines } from './landing/shortLinks';
import { lazyPage } from './lib/staleBuild';
// Eager: the landing page is the most common entry point, so it ships in the
// main bundle rather than costing a round-trip on first paint. Every other
// route — including the drag-and-drop scheduler and its dnd/redux
// dependencies — is loaded on demand, so visiting "/" doesn't pull in code
// for pages most visitors never open.
import WelcomePage from './pages/WelcomePage';
import { APP_PATH } from './models/app';
import { KEYNOTE_PATH } from './models/keynote';
import { LINEUP_PATHS } from './models/lineup';
import { PAST_SUMMITS_PATH } from './models/pastSummits';
import { PRIVACY_PATH } from './models/privacy';
import { PICK_TRACKS_PATH } from './models/pickTracks';

const HomePage = lazyPage(() => import('./pages/HomePage'));
const LoginPage = lazyPage(() => import('./pages/LoginPage'));
const ProfileSetupPage = lazyPage(() => import('./pages/ProfileSetupPage'));
const SchedulePage = lazyPage(() => import('./pages/SchedulePage'));
const AnnouncementsPage = lazyPage(() => import('./pages/AnnouncementsPage'));
const SettingsPage = lazyPage(() => import('./pages/SettingsPage'));
const DirectoryPage = lazyPage(() => import('./pages/DirectoryPage'));
const ResourcesPage = lazyPage(() => import('./pages/ResourcesPage'));
const VersesPage = lazyPage(() => import('./pages/VersesPage'));
const UnsubscribePage = lazyPage(() => import('./pages/UnsubscribePage'));
const VolunteerDashboard = lazyPage(() => import('./pages/VolunteerDashboard'));
const SessionPage = lazyPage(() => import('./pages/SessionPage'));
const TeamTrackPage = lazyPage(() => import('./pages/TeamTrackPage'));
const VolunteerHoursPage = lazyPage(() => import('./pages/VolunteerHoursPage'));
const ExpertApprovalsPage = lazyPage(() => import('./pages/ExpertApprovalsPage'));
const TeamProfilesPage = lazyPage(() => import('./pages/TeamProfilesPage'));
const BeAMentorPage = lazyPage(() => import('./pages/BeAMentorPage'));
const ExpertTracksPage = lazyPage(() => import('./pages/ExpertTracksPage'));
const PickTracksPage = lazyPage(() => import('./pages/PickTracksPage'));
const RoomsPage = lazyPage(() => import('./pages/RoomsPage'));
const MetricsPage = lazyPage(() => import('./pages/MetricsPage'));
const SummitFollowupPage = lazyPage(() => import('./pages/SummitFollowupPage'));
const ArchiePage = lazyPage(() => import('./pages/ArchiePage'));
const NotificationsPage = lazyPage(() => import('./pages/NotificationsPage'));
const PhotoPermissionPage = lazyPage(() => import('./pages/PhotoPermissionPage'));
const SendNotificationPage = lazyPage(() => import('./pages/SendNotificationPage'));
const Summit27Page = lazyPage(() => import('./pages/Summit27Page'));
const KeynotePage = lazyPage(() => import('./pages/KeynotePage'));
const PastSummitsPage = lazyPage(() => import('./pages/PastSummitsPage'));
const PrivacyPage = lazyPage(() => import('./pages/PrivacyPage'));
const LineupPage = lazyPage(() => import('./pages/LineupPage'));
const AppPage = lazyPage(() => import('./pages/AppPage'));

function LegacyApplicationRedirect() {
  const { role } = useParams();
  return <Navigate to={role ? `/login/${role}` : '/login'} replace />;
}

export default function App() {
  return (
    <>
      <ScrollToTop />
      <AppTopBanner />
      <GetTheAppBanner />
      <PageRouteBoundary>
        <Routes>
          <Route path="/" element={<WelcomePage />} />
          <Route path={LINEUP_PATHS.keynote} element={<LineupPage page="keynote" />} />
          <Route path={LINEUP_PATHS.sponsors} element={<LineupPage page="sponsors" />} />
          <Route path={LINEUP_PATHS.team} element={<LineupPage page="team" />} />
          {/* Unlisted until the speaker is announced: nothing links here (src/models/keynote.ts). */}
          <Route path={KEYNOTE_PATH} element={<KeynotePage />} />
          <Route path={PAST_SUMMITS_PATH} element={<PastSummitsPage />} />
          <Route path={APP_PATH} element={<AppPage />} />
          {/* A draft until EAF approves it (src/models/privacy.ts). */}
          <Route path={PRIVACY_PATH} element={<PrivacyPage />} />
          {/* The page's old addresses (until Nov 25 and Dec 26, 2026). */}
          <Route path="/keynote-and-team" element={<Navigate to={LINEUP_PATHS.keynote} replace />} />
          <Route path="/lineup/keynote" element={<Navigate to={LINEUP_PATHS.keynote} replace />} />
          {/* Short links to share (also reached from emeraldsummit27.ehsacademics.org). /disciplines is one too, signed out (VersesPage). */}
          <Route path="/calendar" element={<ToLandingDisciplines view="calendar" />} />
          <Route path="/experts" element={<Navigate to={LINEUP_PATHS.experts} state={{ scrollTo: 'experts' }} replace />} />
          <Route path="/home" element={<HomePage />} />
          <Route path="/login" element={<LoginPage />} />
          {/* From a link that names a role: the same page, with that role ticked later. */}
          <Route path="/login/:role" element={<LoginPage />} />
          {/* The sign-in page's address until Dec 26, 2026, when the role came first. */}
          <Route path="/roles" element={<Navigate to="/login" replace />} />
          <Route path="/apply/:role" element={<LegacyApplicationRedirect />} />
          <Route path="/profile" element={<ProfileSetupPage />} />
          <Route path="/schedule" element={<SchedulePage />} />
          <Route path="/sessions/:id" element={<SessionPage />} />
          <Route path="/team/tracks/:key" element={<TeamTrackPage />} />
          <Route path="/announcements" element={<AnnouncementsPage />} />
          <Route path="/archie" element={<ArchiePage />} />
          <Route path="/summit-27" element={<Navigate to="/summit-27/keynote" replace />} />
          <Route path="/summit-27/:tab" element={<Summit27Page />} />
          <Route path="/notifications" element={<NotificationsPage />} />
          <Route path="/profiles" element={<Navigate to="/account" replace />} />
          <Route path="/account" element={<SettingsPage />} />
          <Route path="/account/:section" element={<SettingsPage />} />
          <Route path="/settings" element={<Navigate to="/account" replace />} />
          <Route path="/settings/profile" element={<Navigate to="/account/edit" replace />} />
          <Route path="/settings/:section" element={<SettingsPage />} />
          <Route path="/directory" element={<Navigate to="/home" replace />} />
          <Route path="/volunteer/contacts" element={<DirectoryPage />} />
          <Route path="/resources" element={<ResourcesPage />} />
          <Route path="/disciplines" element={<VersesPage />} />
          <Route path="/judging" element={<Navigate to="/schedule" replace />} />
          <Route path="/volunteer" element={<VolunteerDashboard />} />
          <Route path="/volunteer/hours" element={<VolunteerHoursPage />} />
          <Route path="/admin/experts" element={<ExpertApprovalsPage />} />
          <Route path="/admin/team" element={<TeamProfilesPage />} />
          <Route path="/expert/beamentor" element={<BeAMentorPage />} />
          <Route path="/expert/tracks" element={<ExpertTracksPage />} />
          <Route path={PICK_TRACKS_PATH} element={<PickTracksPage />} />
          <Route path="/admin/rooms" element={<RoomsPage />} />
          <Route path="/admin/metrics" element={<MetricsPage />} />
          <Route path="/admin/photo-permission" element={<PhotoPermissionPage />} />
          <Route path="/unsubscribe" element={<UnsubscribePage />} />
          <Route path="/admin/send-notification" element={<SendNotificationPage />} />
          <Route path="/follow-up" element={<SummitFollowupPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </PageRouteBoundary>
      <Summit27IntroHost />
    </>
  );
}
