import { afterEach, expect, test } from 'vitest';
import { clearReturn, rememberReturn } from '../../lib/returnAfterSignUp';
import { formFields } from '../profileFields';
import { signUpProgress } from '../signUpProgress';

afterEach(clearReturn);

test.each(['participant', 'attendee', 'volunteer', 'admin', 'expert'])('a new %s never sees a full bar, and it only moves forward', (role) => {
  const questions = 1 + formFields(role, null).length + (role === 'expert' ? 1 : 0);
  const steps = [
    ...Array.from({ length: questions }, (_, i) => signUpProgress(role, null, 'questions', i)),
    signUpProgress(role, null, 'agreement'),
    ...(role === 'expert' ? [signUpProgress(role, null, 'beamentor')] : []),
    signUpProgress(role, null, 'tracks'),
  ];
  // Nothing done on the first step, one more on each step, one left on the last.
  expect(steps.map((s) => s.done)).toEqual(steps.map((_, i) => i));
  expect(new Set(steps.map((s) => s.total))).toEqual(new Set([steps.length]));
});

test('someone going back to the track they came from has no tracks step', () => {
  const before = signUpProgress('participant', null, 'agreement').total;
  rememberReturn('/sessions/1', '1', 'Genetics');
  expect(signUpProgress('participant', null, 'agreement').total).toBe(before - 1);
});

test("an 8th grader's parent questions count too, and the bar still only moves forward", () => {
  const steps = [
    ...Array.from({ length: 7 }, (_, i) => signUpProgress('participant', null, 'questions', i, '8')),
    signUpProgress('participant', null, 'agreement', 0, '8'),
    signUpProgress('participant', null, 'tracks', 0, '8'),
  ];
  expect(steps.map((s) => s.done)).toEqual(steps.map((_, i) => i));
  expect(new Set(steps.map((s) => s.total))).toEqual(new Set([steps.length]));
});
