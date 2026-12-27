// Store links for the Emerald Summit app, used by its page (/app,
// src/pages/AppPage.tsx), the bar at the top of the site (AppTopBanner.tsx)
// and the card phones see (GetTheAppBanner.tsx).
//
// Leave a link null until the app is live in that store, so nobody is sent to
// a page that 404s: the page then says "Coming soon to Google Play", and
// Android phones don't get the card. When it goes live, paste the link here and
// push to main; everything else follows.
//
//   iOS:     live since Dec 26, 2026.
//   Android: https://play.google.com/store/apps/details?id=com.emeraldsummit.emerald_summit
//            (the applicationId in the app repo's android/app/build.gradle.kts;
//            check it, the app may move to the school's account under a new one)
import type { DevicePlatform } from './device';

export const APP_STORE_URL: string | null = 'https://apps.apple.com/us/app/emerald-summit/id6851386344';
export const PLAY_STORE_URL: string | null = null;

export function storeUrlFor(platform: DevicePlatform): string | null {
  if (platform === 'ios') return APP_STORE_URL;
  if (platform === 'android') return PLAY_STORE_URL;
  return null;
}

export function storeNameFor(platform: DevicePlatform): string {
  return platform === 'ios' ? 'the App Store' : 'Google Play';
}
