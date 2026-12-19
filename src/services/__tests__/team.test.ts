import { expect, test } from 'vitest';
import { teamMemberFromRow } from '../team';

test('database rows become Team profiles: unknown keys are dropped and bios link the tracks they lead', () => {
  const m = teamMemberFromRow({
    id: 'new-lead', name: ' New Lead ', role: 'Genetics Track Lead', section: 'ambassadors', leads_section: false,
    photo_url: null, bio: 'I lead Genetics.', affiliations: ['genetics', 'not-a-key'],
  });
  expect(m).toMatchObject({ id: 'new-lead', name: 'New Lead', affiliations: ['genetics'], photo: undefined, leadsSection: undefined });
  expect(m.mentions).toContainEqual({ text: 'Genetics', target: 'genetics' });
});

test('a seeded profile keeps its curated link phrases', () => {
  const m = teamMemberFromRow({ id: 'deep-shah', name: 'Deep Shah', role: '', section: 'ambassadors', bio: '', affiliations: ['engineering-exhibits'], leads_section: true });
  expect(m.leadsSection).toBe(true);
  expect(m.mentions[0]).toEqual({ text: 'Engineering Exhibits', target: 'engineering-exhibits' });
});
