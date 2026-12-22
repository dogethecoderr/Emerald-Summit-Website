import { expect, test } from 'vitest';
import { expandAffiliations, teamLinkHref, teamMentions, teamTextParts, teamTrackDestination, teamTrackMatches, trackBaseTitle } from '../teamLinks';

test('Engineering Exhibits cannot resolve to a presentation or another discipline', () => {
  expect(teamTrackMatches('engineering-exhibits', [
    { id: 'engineering-presentations', title: 'Engineering Presentations', track: 'techverse', trackName: 'Engineering Exhibits' },
    { id: 'unrelated-exhibits', title: 'Engineering Exhibits', track: 'novasphere' },
    { id: 'live-engineering-exhibits', title: 'Engineering Exhibits', track: 'techverse' },
  ]).map((session) => session.id)).toEqual(['live-engineering-exhibits']);
});

test('canonical labels and known aliases resolve to real session IDs', () => {
  expect(teamTrackMatches('computer-science-presentations', [
    { id: 'cs-talks', title: 'Comp Sci Presentations', track: 'techverse' },
    { id: 'cs-exhibits', title: 'Computer Science Exhibits', track: 'techverse' },
  ]).map((session) => session.id)).toEqual(['cs-talks']);
  expect(teamTrackMatches('marketing', [
    { id: 'marketing-id', title: 'Marketing', track: 'ventureverse' },
  ]).map((session) => session.id)).toEqual(['marketing-id']);
});

test('an exact combined track title takes precedence and ambiguous slots remain choices', () => {
  expect(teamTrackMatches('art-literature', [
    { id: 'art-workshop', title: 'Art Workshop', track: 'imaginex' },
    { id: 'art-literature', title: 'Art & Literature', track: 'imaginex' },
  ]).map((session) => session.id)).toEqual(['art-literature']);
  expect(teamTrackMatches('cadathon', [
    { id: 'morning-cad', title: 'CADathon', track: 'techverse' },
    { id: 'afternoon-cad', title: 'CADathon', track: 'techverse' },
  ])).toHaveLength(2);
  expect(teamTrackMatches('cadathon', [])).toEqual([]);
});

test('curated links preserve the paragraph and use the longest matching phrase', () => {
  const text = 'I lead Engineering Exhibits, CADATHON, and more.';
  const parts = teamTextParts(text, [
    { text: 'Engineering Exhibit', target: 'engineering-exhibits' },
    { text: 'Engineering Exhibits', target: 'engineering-exhibits' },
    { text: 'CADathon', target: 'cadathon' },
  ]);
  expect(parts.map((part) => part.text).join('')).toBe(text);
  expect(parts.filter((part) => part.target).map((part) => part.text))
    .toEqual(['Engineering Exhibits', 'CADATHON']);
  const boundaries = teamTextParts('I study epigenetics and lead genetics.', [{ text: 'genetics', target: 'genetics' }]);
  expect(boundaries.filter((part) => part.target).map((part) => part.text)).toEqual(['genetics']);
});

test('discipline affiliations retain discipline navigation while track links use stable aliases', () => {
  expect(teamLinkHref('imaginex')).toBe('/disciplines?verse=imaginex');
  expect(teamLinkHref('cadathon')).toBe('/team/tracks/cadathon');
});

test('the Team runs organizers first, then by discipline, a discipline lead before its track leads', async () => {
  const { TEAM_MEMBERS } = await import('../team');
  const { sortTeam, mainDiscipline } = await import('../teamLinks');
  const sorted = sortTeam(TEAM_MEMBERS);
  const groups = sorted.map((m) => mainDiscipline(m) ?? 'organizers');
  const order = ['organizers', 'techverse', 'ventureverse', 'biosphere', 'novasphere', 'civicverse', 'imaginex'];
  expect(groups.map((g) => order.indexOf(g))).toEqual([...groups.map((g) => order.indexOf(g))].sort((a, b) => a - b));
  expect(sorted[0].role).toBe('Event Organization Lead');
  expect(sorted.length).toBe(TEAM_MEMBERS.length);
});

test('every team photo points at a file in public/', async () => {
  const { existsSync } = await import('node:fs');
  const { TEAM_MEMBERS } = await import('../team');
  const photos = TEAM_MEMBERS.flatMap((m) => (m.photo ? [m.photo] : []));
  expect(photos.length).toBeGreaterThan(0);
  for (const photo of photos) expect(existsSync(`public${photo}`), photo).toBe(true);
});

test('the Team splits into its five sections, each section lead first', async () => {
  const { TEAM_MEMBERS } = await import('../team');
  const { teamSections } = await import('../teamLinks');
  const sections = teamSections(TEAM_MEMBERS);
  expect(sections.map((s) => s.title)).toEqual(['Event Organizers', 'Developers', 'Ambassadors', 'EAF Team', 'Parent Volunteers']);
  expect(sections.flatMap((s) => s.members).length).toBe(TEAM_MEMBERS.length);
  const ambassadors = sections[2].members.map((m) => m.id);
  expect(ambassadors.slice(0, 2).sort()).toEqual(['deep-shah', 'guhan-bala']);
  expect(sections[0].members[0].id).toBe('riddhi-krishnan');
  expect(sections[0].members.every((m) => m.role === 'Event Organization Lead')).toBe(true);
});

test('the EAF Team: president, treasurer and secretary first, the principals last, anyone else between', async () => {
  const { teamSections } = await import('../teamLinks');
  const eaf = (id: string) => ({ id, name: id, role: '', section: 'eaf' as const, bio: '', affiliations: [], mentions: [] });
  const members = ['ms-deepa', 'jennifer-ng', 'jennifer-nikki', 'someone-new', 'lenni-velez', 'mr-paliwal', 'reshma-kantesh'].map(eaf);
  expect(teamSections(members).find((s) => s.key === 'eaf')!.members.map((m) => m.id)).toEqual([
    'mr-paliwal', 'ms-deepa', 'reshma-kantesh', 'jennifer-ng', 'someone-new', 'jennifer-nikki', 'lenni-velez',
  ]);
});

const PARTS = [
  { id: 'pd-1', title: 'Product Design (Part 1)', track: 'techverse', time: '9:30 AM', capacity: 20, enrolled: 0 },
  { id: 'pd-2', title: 'Product Design (Part 2)', track: 'techverse', time: '11:00 AM', capacity: 20, enrolled: 0 },
];

test('a track link lands on Part 1, or Part 2 once Part 1 is full, never a choice', () => {
  expect(teamTrackDestination('product-design', PARTS)?.id).toBe('pd-1');
  expect(teamTrackDestination('session:pd-1+pd-2', PARTS)?.id).toBe('pd-1');
  const full = [{ ...PARTS[0], enrolled: 20 }, PARTS[1]];
  expect(teamTrackDestination('product-design', full)?.id).toBe('pd-2');
  expect(teamTrackDestination('session:pd-1+pd-2', full)?.id).toBe('pd-2');
  // Both full: the earliest.
  expect(teamTrackDestination('product-design', [full[0], { ...PARTS[1], enrolled: 20 }])?.id).toBe('pd-1');
  expect(teamTrackDestination('session:gone', PARTS)).toBeNull();
});

test('an older track key becomes the exact Parts it matches in the picker', () => {
  expect(trackBaseTitle('Product Design (Part 2)')).toBe('Product Design');
  expect(expandAffiliations(['product-design', 'biosphere', 'cadathon'], PARTS)).toEqual(['session:pd-1', 'session:pd-2', 'biosphere', 'cadathon']);
});

test('a bio names the Parts someone leads: the shared name opens their Parts, each full title its own', () => {
  const mentions = teamMentions('guhan', ['session:pd-1', 'session:pd-2'], [], PARTS);
  expect(mentions).toEqual(expect.arrayContaining([
    { text: 'Product Design', target: 'session:pd-1+pd-2' },
    { text: 'Product Design (Part 2)', target: 'session:pd-2' },
  ]));
  expect(teamLinkHref('session:pd-1+pd-2')).toBe('/team/tracks/session%3Apd-1%2Bpd-2');
  // A curated phrase for that track follows the exact Parts.
  const curated = [{ id: 'guhan', mentions: [{ text: 'Product Design', target: 'product-design' as const }] }];
  expect(teamMentions('guhan', ['session:pd-2'], curated, PARTS)).toEqual(expect.arrayContaining([{ text: 'Product Design', target: 'session:pd-2' }]));
});
