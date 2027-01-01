// The iPhone and iPad app shows two pages of this site inside itself: the
// keynote page and EAF over the years (app repo lib/screens/web_story_screen.dart).
// It opens them with ?in-app=1, and the page then leaves out what belongs to a
// website (menu, footer, the bars about the app), keeps clear of the phone's
// status bar, and tells the app what it is doing through `SummitApp`, the
// channel the app's web view adds. Opened in a browser with the same address,
// the page just has no menu and the messages go nowhere.
import { useEffect, useState } from 'react';
import type { ThemeSetting } from '../context/ThemeContext';

/**
 * `ready`: the 3D picture is drawn (or it can't be, and the still one is up),
 * so the app can take its own opening picture away. `failed`: the page didn't
 * load. `tick`: another stop went by. `explore`: the button that leads into
 * the Summit. `covered` / `uncovered`: a photo is open over the page.
 */
export type AppMessage = 'ready' | 'failed' | 'tick' | 'explore' | 'covered' | 'uncovered';

declare global {
  interface Window {
    SummitApp?: { postMessage(message: string): void };
    /** The app calls this as its opening picture starts to clear. */
    summitOpen?: () => void;
  }
}

export interface InApp {
  /** Room the phone keeps at the top and bottom of the screen, in CSS pixels. */
  top: number;
  bottom: number;
  /** The app's light or dark setting, for the sky. */
  theme: ThemeSetting;
}

/** What the app asked for in the address, or null in a browser. */
export function readInApp(search: string): InApp | null {
  const q = new URLSearchParams(search);
  if (q.get('in-app') !== '1') return null;
  const inset = (name: string) => {
    const n = Number(q.get(name));
    return Number.isFinite(n) ? Math.min(120, Math.max(0, n)) : 0;
  };
  const theme = q.get('theme');
  return { top: inset('top'), bottom: inset('bottom'), theme: theme === 'light' || theme === 'dark' ? theme : 'system' };
}

/** Read once per page: nothing the page does changes it. */
export function useInApp(): InApp | null {
  const [inApp] = useState(() => (typeof window === 'undefined' ? null : readInApp(window.location.search)));
  return inApp;
}

export function tellApp(message: AppMessage): void {
  window.SummitApp?.postMessage(message);
}

/**
 * Waits for the page's lettering and these pictures, so nothing pops in while
 * the app's opening picture clears; gives up after a moment on a slow connection.
 */
export async function settled(...pictures: string[]): Promise<void> {
  const loaded = pictures.map((src) => {
    const img = new Image();
    img.src = src;
    return img.decode().catch(() => {});
  });
  await Promise.race([Promise.all([document.fonts?.ready, ...loaded]), new Promise((r) => setTimeout(r, 2500))]);
}

/**
 * Tells the app the page is drawn, and waits until its opening picture starts
 * to clear, so the page's entrance plays in view. In a browser it goes ahead.
 */
export function opened(): Promise<void> {
  const clearing = window.SummitApp
    ? new Promise<void>((go) => {
        window.summitOpen = go;
        setTimeout(go, 2000);
      })
    : Promise.resolve();
  tellApp('ready');
  return clearing;
}

/** A tick for the app to play as each of these elements goes by, either way. */
export function useAppTicks(on: boolean, selector: string): void {
  useEffect(() => {
    if (!on) return;
    let passed: number | null = null;
    const update = () => {
      const line = window.innerHeight * 0.7;
      const now = [...document.querySelectorAll(selector)].filter((el) => el.getBoundingClientRect().top < line).length;
      if (passed !== null && now !== passed) tellApp('tick');
      passed = now;
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, [on, selector]);
}
