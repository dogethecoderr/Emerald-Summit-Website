// The Summit's basic facts, shared by the landing page (src/pages/WelcomePage.tsx)
// and the portal's Summit '27 page (src/pages/Summit27Page.tsx) so both stay in step.
export const VENUE = 'Emerald High School, Dublin, CA';
export const SUMMIT_DATE_LABEL = 'Saturday, January 23, 2027';
/** When the day starts (SUMMIT_HOURS), in Dublin's time wherever the visitor is; the landing page counts down to it. */
export const SUMMIT_START = new Date('2027-01-23T09:00:00-08:00');
export const SUMMIT_HOURS = '9 AM to 5 PM';
export const SUMMIT_ABOUT =
  'A day at Emerald High where students share project ideas, work on them together, and get feedback from visiting experts across six disciplines.';
