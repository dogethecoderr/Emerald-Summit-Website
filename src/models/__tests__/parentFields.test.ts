import { expect, test } from 'vitest';
import { answersToSave, askedFields, detailLabel, formFields, PARENT_FIELDS, parentProblem } from '../profileFields';

const keys = (role: string, grade?: string) => askedFields(formFields(role, null), grade).map((f) => f.key);

test('only an 8th grade participant is asked for a parent, right after the grade', () => {
  expect(keys('participant', '8')).toEqual(['school', 'grade', 'parent_name', 'parent_phone', 'parent_email', 'phone']);
  for (const grade of [undefined, '', '9', '12']) expect(keys('participant', grade)).toEqual(['school', 'grade', 'phone']);
  for (const role of ['attendee', 'expert', 'volunteer', 'admin']) expect(keys(role, '8').join()).not.toContain('parent');
  expect(PARENT_FIELDS.every((f) => f.required)).toBe(true);
});

test('parent details are cleared when the grade is no longer 8th, and never added for others', () => {
  const answers = { school: 'DHS', grade: '9', phone: '', parent_name: 'Ana', parent_phone: '9255550100', parent_email: 'a@b.co' };
  expect(answersToSave(askedFields(formFields('participant', null), '9'), answers))
    .toEqual({ school: 'DHS', grade: '9', phone: '', parent_name: '', parent_phone: '', parent_email: '' });
  expect(answersToSave(formFields('participant', null), { school: 'DHS', grade: '9' }))
    .toEqual({ school: 'DHS', grade: '9', phone: '' });
});

test('a parent number needs 10 digits and an email needs to look like one', () => {
  const [name, phone, email] = PARENT_FIELDS;
  expect(parentProblem(name, 'Ana')).toBeNull();
  expect(parentProblem(phone, '925555')).toMatch(/10-digit/);
  expect(parentProblem(phone, '9255550100')).toBeNull();
  expect(parentProblem(email, 'ana@')).toMatch(/email address/);
  expect(parentProblem(email, ' ana@example.com ')).toBeNull();
});

test('organizers see readable labels on the roster', () => {
  expect(['parent_name', 'parent_phone', 'parent_email'].map(detailLabel)).toEqual(['Parent name', 'Parent phone', 'Parent email']);
});
