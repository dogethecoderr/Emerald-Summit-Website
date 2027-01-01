import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { X } from '@/components/icons';
import { currentPlatform } from '@/lib/device';
import { APP_STORE_URL, PLAY_STORE_URL, storeUrlFor } from '@/lib/appStores';
import { useInApp } from '@/lib/inApp';
import { APP_PATH } from '@/models/app';

// The bar at the very top of the website that says the app is out. It's part
// of the page (it scrolls away with it), not a popup. The X closes it for the
// visit; the next time someone opens the site it's back. iPhones and iPads go
// straight to the App Store, everyone else to the app's page (/app), which has
// no bar of its own. Its height is --app-bar-h in src/index.css.

const CLOSED_KEY = 'app_bar_closed';
// Used when storage is blocked, so closing it still holds for this tab.
let closedInMemory = false;

/** Closed with the X on this visit; the card phones see then stays away too. */
export function appBarClosed(): boolean {
  try {
    return closedInMemory || sessionStorage.getItem(CLOSED_KEY) === '1';
  } catch {
    return closedInMemory;
  }
}

function rememberClosed(): void {
  closedInMemory = true;
  try {
    sessionStorage.setItem(CLOSED_KEY, '1');
  } catch {
    // Storage blocked: the in-memory copy covers this tab.
  }
}

export default function AppTopBanner() {
  const { pathname } = useLocation();
  const [platform] = useState(currentPlatform);
  const [closed, setClosed] = useState(appBarClosed);
  const inApp = useInApp();
  if (inApp || closed || pathname === APP_PATH || !(APP_STORE_URL || PLAY_STORE_URL)) return null;

  const store = storeUrlFor(platform);
  const button = 'shrink-0 rounded-full bg-white px-4 py-1.5 text-[13px] font-semibold text-emerald-deep transition-colors hover:bg-mist';
  return (
    <aside className="app-bar" aria-label="The Emerald Summit app">
      <img src="/apple-touch-icon-dragon.png" alt="" width={28} height={28} className="h-7 w-7 shrink-0 rounded-md" />
      <p className="min-w-0 text-[13px] leading-tight sm:text-sm">
        <strong className="font-semibold max-sm:block">The Summit app is here.</strong>{' '}
        <span className="text-white/90">
          {store ? 'Notifications and QR pass.' : platform === 'android' ? 'On iPhone now, Android soon.' : 'Download it free on iPhone and iPad.'}
        </span>
      </p>
      {store ? (
        <a href={store} target="_blank" rel="noopener noreferrer" className={button}>Download</a>
      ) : (
        <Link to={APP_PATH} className={button}>{platform === 'android' ? 'See it' : 'Get the app'}</Link>
      )}
      <button
        type="button"
        aria-label="Close"
        className="app-bar__close"
        onClick={() => {
          rememberClosed();
          setClosed(true);
        }}
      >
        <X className="h-4 w-4" />
      </button>
    </aside>
  );
}
