import { expect, test } from 'vitest';
import { stepsAfterLine, stepsLeftTitle } from '../signUpSteps';

test('the agreement page only says last step when it is', () => {
  expect(stepsLeftTitle([])).toBe('One last step');
  expect(stepsAfterLine([])).toBeNull();
  expect(stepsLeftTitle(['picking your tracks'])).toBe('Two steps left');
  expect(stepsAfterLine(['picking your tracks'])).toBe('After this: picking your tracks.');
  expect(stepsLeftTitle(['BeAMentor clearance', 'picking your tracks'])).toBe('Three steps left');
  expect(stepsAfterLine(['BeAMentor clearance', 'picking your tracks'])).toBe('After this: BeAMentor clearance, then picking your tracks.');
});
