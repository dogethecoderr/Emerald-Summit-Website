/**
 * Whether the role sign-in and sign-up pages offer the emailed sign-in code.
 *
 * Turned off for now (Dec 20, 2026): those pages show only Google (and
 * LinkedIn for experts). The code flow is all still in LoginPage and
 * services/auth; set this back to true and push to bring the email box back.
 * Organizer sign in keeps it either way, because test accounts sign in
 * through that box.
 */
export const isEmailCodeSignInEnabled: boolean = false;
