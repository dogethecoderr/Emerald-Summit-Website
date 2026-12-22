/**
 * Whether the role sign-in and sign-up pages offer the emailed sign-in code.
 *
 * On since Dec 22, 2026 (it was off for two days while email moved to a new
 * Resend account). If codes stop arriving, set this to false and push: those
 * pages then show only Google (and LinkedIn for experts). Organizer sign in
 * keeps the email box either way, because test accounts sign in through it.
 */
export const isEmailCodeSignInEnabled: boolean = true;
