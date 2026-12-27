/**
 * The big buttons on the sign-in page and in the sign-up questions: thick
 * bottom edge, and they press down when tapped. Add the colours.
 */
export const AUTH_BUTTON =
  'flex h-[54px] w-full items-center justify-center gap-3 rounded-[16px] border-2 border-b-4 px-4 text-[17px] transition-[transform,border-width,background-color] duration-100 active:translate-y-0.5 active:border-b-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-60 motion-reduce:transition-none';

/** White card button (Google, email). */
export const AUTH_BUTTON_PLAIN = `${AUTH_BUTTON} font-medium border-border bg-card text-foreground hover:bg-secondary/60`;

/** Apple's own colours: black, or white in the dark theme. */
export const AUTH_BUTTON_APPLE = `${AUTH_BUTTON} font-medium border-black border-b-neutral-600 bg-black text-white hover:bg-neutral-900 dark:border-white dark:border-b-neutral-400 dark:bg-white dark:text-black dark:hover:bg-neutral-200`;

/** The green Continue. */
export const AUTH_BUTTON_GO = `${AUTH_BUTTON} font-bold border-primary border-b-emerald-deep bg-primary text-primary-foreground hover:bg-primary/90 dark:border-b-emerald`;
