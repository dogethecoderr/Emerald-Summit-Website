// How far along sign-up someone is, for the bar at the top of each step
// (components/SignUpProgress.tsx).
import { pendingReturn } from '../lib/returnAfterSignUp';
import { askedFields, formFields } from './profileFields';

export type SignUpStage = 'questions' | 'agreement' | 'beamentor' | 'tracks';

/** Steps done and steps in all. `question` is how many questions are answered so far; `grade` adds the parent questions for an 8th grader. */
export function signUpProgress(
  role: string | undefined,
  subtype: string | null | undefined,
  stage: SignUpStage,
  question = 0,
  grade?: string,
): { done: number; total: number } {
  const expert = role === 'expert';
  // The role, the name, the role's questions, and an expert's headshot.
  const questions = 2 + askedFields(formFields(role, subtype), grade).length + (expert ? 1 : 0);
  const after: SignUpStage[] = ['agreement'];
  if (expert) after.push('beamentor');
  // Someone who signed up from a track goes back to it instead of picking.
  if (stage === 'tracks' || pendingReturn() == null) after.push('tracks');
  const done = stage === 'questions' ? Math.min(question, questions - 1) : questions + after.indexOf(stage);
  return { done, total: questions + after.length };
}
