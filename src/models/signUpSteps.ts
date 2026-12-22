// How many sign-up steps are left, for the agreement page (the Code of Conduct
// or the Guest Expert Policy). It used to say "One last step" to a new account
// with BeAMentor or Pick your tracks still to come. The app says the same
// (lib/models/sign_up_steps.dart).

const COUNTS = ['One last step', 'Two steps left', 'Three steps left', 'Four steps left'];

/** The page's title, counting this step and the ones `after` it. */
export function stepsLeftTitle(after: string[]): string {
  return COUNTS[Math.min(after.length, COUNTS.length - 1)];
}

/** "After this: BeAMentor clearance, then picking your tracks." Null when this is the last one. */
export function stepsAfterLine(after: string[]): string | null {
  return after.length === 0 ? null : `After this: ${after.join(', then ')}.`;
}
