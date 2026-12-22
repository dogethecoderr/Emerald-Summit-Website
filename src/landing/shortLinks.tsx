import { Navigate } from 'react-router-dom';
import type { ExploreView } from '../components/verse/DisciplinesExplorer';

/** Router state for a short link: open "/" already at this section, with no intro and no long glide down. */
export interface JumpState { scrollTo: string; jump: true }

/** Where the calendar starts on the landing page: at the heading above the view switch. */
export const CALENDAR_ID = 'calendar';

/** /calendar, and /disciplines signed out: the landing page's Disciplines section in the view asked for. */
export function ToLandingDisciplines({ view }: { view: ExploreView }) {
  const calendar = view === 'calendar';
  const state: JumpState = { scrollTo: calendar ? CALENDAR_ID : 'disciplines', jump: true };
  return <Navigate to={calendar ? '/?view=calendar' : '/'} state={state} replace />;
}

/** How long the page may keep growing above the section (lazy parts, fonts) before we stop following it. */
const FOLLOW_MS = 4000;

/**
 * Puts a section at the top of the screen and keeps it there while the page
 * around it finishes loading, until the reader scrolls. Returns its cleanup.
 *
 * A tab opened in the background draws nothing until someone looks at it, so
 * this jumps right away and counts FOLLOW_MS from the first frame drawn.
 */
export function jumpToSection(id: string): () => void {
  const go = () => document.getElementById(id)?.scrollIntoView({ behavior: 'instant', block: 'start' });
  let timer: ReturnType<typeof setTimeout> | undefined;
  go();
  const frame = requestAnimationFrame(() => {
    go();
    timer = setTimeout(stop, FOLLOW_MS);
  });
  const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(go);
  ro?.observe(document.body);
  const input = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const;
  const stop = () => {
    cancelAnimationFrame(frame);
    ro?.disconnect();
    clearTimeout(timer);
    input.forEach((e) => window.removeEventListener(e, stop));
  };
  input.forEach((e) => window.addEventListener(e, stop, { passive: true }));
  return stop;
}
