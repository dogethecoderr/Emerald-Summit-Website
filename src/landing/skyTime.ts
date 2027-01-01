// The time of day outside in the 3D backdrops (campusScene.ts, bridgeScene.ts).
import { useEffect, useState } from 'react';
import { DARK_FROM_HOUR, LIGHT_FROM_HOUR, useTheme, type ThemeSetting } from '../context/ThemeContext';
import { useInApp } from '../lib/inApp';

export type SkyTime = 'morning' | 'day' | 'evening' | 'night';

/** System follows the viewer's clock, night being the site's own dark hours; Light is always morning and Dark always night. */
export function skyTimeFor(setting: ThemeSetting, date: Date): SkyTime {
  if (setting === 'light') return 'morning';
  if (setting === 'dark') return 'night';
  const h = date.getHours();
  if (h >= DARK_FROM_HOUR || h < LIGHT_FROM_HOUR) return 'night';
  return h < 11 ? 'morning' : h < 16 ? 'day' : 'evening';
}

/** The current sky time, re-checked every minute and when the tab comes back. */
export function useSkyTime(): SkyTime {
  const { setting } = useTheme();
  // Inside the app, its own light or dark setting counts.
  const inApp = useInApp();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const update = () => setNow(new Date());
    const timer = window.setInterval(update, 60_000);
    document.addEventListener('visibilitychange', update);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', update);
    };
  }, []);
  return skyTimeFor(inApp?.theme ?? setting, now);
}
