import { expect, test } from 'vitest';
import { matchExpertDiscipline, matchReason, withinDisciplines } from '../expertDiscipline';

// The same cases as the app's test/expert_discipline_match_test.dart.
const pick = (a: { expertise?: string; title?: string; bio?: string }) => matchExpertDiscipline(a).disciplineId;

test('clear areas of expertise land in their discipline', () => {
  const cases: Record<string, string> = {
    'Music': 'imaginex',
    'Music production': 'imaginex',
    'Theatre': 'imaginex',
    'Musical theater': 'imaginex',
    'Drama & Improv': 'imaginex',
    'Graphic design': 'imaginex',
    'Creative writing, poetry': 'imaginex',
    'Robotics': 'techverse',
    'Software engineering': 'techverse',
    'Machine learning / AI': 'techverse',
    'Civil engineering': 'techverse',
    'Product design': 'techverse',
    'CAD and 3D printing': 'techverse',
    'Genetics': 'biosphere',
    'Clinical psychology': 'biosphere',
    'Public health': 'biosphere',
    'Neuroscience': 'biosphere',
    'Astrophysics': 'novasphere',
    'Climate change and sustainability': 'novasphere',
    'Organic chemistry': 'novasphere',
    'Marine biology': 'novasphere',
    'Constitutional law': 'civicverse',
    'Public policy': 'civicverse',
    'Political science': 'civicverse',
    'Entrepreneurship': 'ventureverse',
    'Digital marketing': 'ventureverse',
    'Startups and venture capital': 'ventureverse',
  };
  for (const [expertise, id] of Object.entries(cases)) expect(pick({ expertise }), expertise).toBe(id);
});

test('a phrase uses up the words inside it', () => {
  expect(pick({ expertise: 'Sound engineer' })).toBe('imaginex');
  expect(pick({ expertise: 'State of the art robotics' })).toBe('techverse');
  expect(pick({ expertise: 'Martial arts' })).toBeNull();
  expect(pick({ expertise: 'Drug development' })).toBe('biosphere');
  expect(pick({ expertise: 'Acting director of operations' })).toBeNull();
  expect(pick({ expertise: 'Threat actor research' })).toBe('techverse');
  expect(pick({ expertise: 'Artificial intelligence' })).toBe('techverse');
  expect(pick({ expertise: 'Literature review methods' })).toBeNull();
});

test('words that fit several disciplines decide nothing', () => {
  for (const vague of ['Design', 'Science', 'Research', 'Data', 'Leadership', 'Consulting', 'Education', 'Director']) {
    const m = matchExpertDiscipline({ expertise: vague });
    expect(m.disciplineId, vague).toBeNull();
    expect(m.candidates, vague).toEqual([]);
  }
});

test('one answer naming two disciplines always asks; a shared phrase can be settled later', () => {
  expect(matchExpertDiscipline({ expertise: 'Music and marketing', title: 'Founder' }).candidates)
    .toEqual(['ventureverse', 'imaginex']);
  expect(matchExpertDiscipline({ expertise: 'Bioengineering' }).candidates).toEqual(['techverse', 'biosphere']);
  expect(pick({ expertise: 'Robotics, Bioengineering', title: 'Senior Robotics Engineer' })).toBe('techverse');
  const narrowed = matchExpertDiscipline({ expertise: 'Bioengineering', title: 'Geneticist' });
  expect(narrowed.disciplineId).toBe('biosphere');
  expect(narrowed.fields).toEqual(['expertise', 'title']);
  expect(matchExpertDiscipline({ expertise: 'Game design', title: 'Attorney' }).candidates).toEqual(['techverse', 'imaginex']);
  expect(pick({ expertise: 'Graphic design', bio: 'I build brand identities for startups' })).toBe('imaginex');
});

test('falls back to the job title, then the bio', () => {
  const byTitle = matchExpertDiscipline({ expertise: 'Leadership', title: 'Trial attorney' });
  expect(byTitle.disciplineId).toBe('civicverse');
  expect(matchReason(byTitle, { expertise: 'Leadership', title: 'Trial attorney' })).toBe('Based on your job title: Trial attorney');
  const byBio = matchExpertDiscipline({ expertise: 'Mentoring', bio: 'I am a biology researcher studying coral reefs' });
  expect(byBio.candidates).toEqual(['biosphere', 'novasphere']);
  expect(byBio.fields).toEqual(['bio']);
  expect(pick({ bio: 'I am a civil engineer who plans bike-friendly city streets' })).toBe('techverse');
});

test('the reason names the answer, and only disciplines that exist are offered', () => {
  const m = matchExpertDiscipline({ expertise: 'Music production' });
  expect(matchReason(m, { expertise: 'Music production ' })).toBe('Based on your area of expertise: Music production');
  expect(withinDisciplines(m, ['techverse']).disciplineId).toBeNull();
  expect(withinDisciplines(matchExpertDiscipline({ expertise: 'Music and marketing' }), ['imaginex', 'techverse']).disciplineId)
    .toBe('imaginex');
});
