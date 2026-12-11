import { describe, expect, it, test } from 'vitest';
import {
  addModesForRole,
  conflictMessage,
  gradeBlockFromError,
  myProjectFromRow,
  mustHandOff,
  normalizeTeamCode,
  parseQuestions,
  participationClosed,
  participationGradeBlock,
  registrationAsksAnything,
  registrationResultFrom,
  teamCodePrefix,
  teamLookupFrom,
  teamLookupProblem,
} from '../registration';
import { isRealSchoolName, missingGateField, formFields } from '../profileFields';
import { canonicalSchoolName } from '../schools';
import { countBy, crossTab, expertSummary, gradeLabel, registeredPeople, roster, summitMetricsFrom, type SummitMetrics } from '../metrics';
import { safeAttachmentUrl } from '../../services/announcements';

describe('registration rules ported from the app', () => {
  test('register_for_session outcomes map like RegistrationResult', () => {
    expect(registrationResultFrom({ outcome: 'added', team_code: 'TV1234' })).toEqual({ outcome: 'added', teamCode: 'TV1234', projectName: null });
    expect(registrationResultFrom({ outcome: 'added', team_code: 'TV1234', project_name: "Alex's team" }))
      .toEqual({ outcome: 'added', teamCode: 'TV1234', projectName: "Alex's team" });
    expect(registrationResultFrom({ outcome: 'conflict', conflicting_title: 'Robots', conflict_kind: 'managing' }))
      .toEqual({ outcome: 'conflict', conflictingTitle: 'Robots', conflictKind: 'managing' });
    expect(registrationResultFrom({ outcome: 'choose_new_owner' })).toEqual({
      outcome: 'invalid_project',
      message: 'You own this team. Choose a teammate to take over before you leave.',
    });
    expect(registrationResultFrom({ outcome: 'participation_closed' }).outcome).toBe('participation_closed');
  });

  test('conflict wording follows the role, like the app', () => {
    expect(conflictMessage('managing', 'Robots', 'admin')).toContain('Stop managing that one first');
    expect(conflictMessage('managing', 'Robots', 'volunteer')).toContain('Ask an organizer to take you off');
    expect(conflictMessage('managing_this', null, 'participant')).toBe("You're managing this track, so you can't also sign up for it.");
  });

  test('each role gets the app\'s add choices', () => {
    expect(addModesForRole('participant')).toEqual(['participate', 'spectate']);
    expect(addModesForRole('volunteer')).toEqual(['participate', 'spectate']);
    expect(addModesForRole('expert')).toEqual(['expert', 'spectate']);
    expect(addModesForRole('admin')).toEqual(['participate', 'spectate', 'manage']);
    expect(addModesForRole('attendee')).toEqual(['spectate']);
  });

  test('team codes and lookups', () => {
    expect(normalizeTeamCode(' tv 48 21 ')).toBe('TV4821');
    expect(teamCodePrefix('techverse', 'TechVerse')).toBe('TV');
    expect(teamCodePrefix('newone', 'Art Lab')).toBe('AL');
    expect(teamLookupProblem(teamLookupFrom({ outcome: 'full', project_name: 'Rover', member_count: 4, max_team_size: 4 })))
      .toBe('"Rover" is full (4 of 4 members).');
    expect(teamLookupProblem(teamLookupFrom({ outcome: 'found' }))).toBeNull();
  });

  test('an owner with teammates must hand the team over before leaving', () => {
    const project = myProjectFromRow({
      mode: 'team', project_name: 'Rover', team_code: 'TV1', is_owner: true, max_team_size: 4,
      member_details: [{ id: 'a', name: 'A', is_owner: true }, { id: 'b', name: 'B', is_owner: false }],
    });
    expect(mustHandOff(project)).toBe(true);
    expect(mustHandOff({ ...project!, members: project!.members.slice(0, 1) })).toBe(false);
    expect(myProjectFromRow({ mode: null })).toBeNull();
  });

  test('questions and the participant deadline parse safely', () => {
    expect(parseQuestions('[{"id":"q1","prompt":"Why?"},{"id":"","prompt":"x"}]')).toEqual([{ id: 'q1', prompt: 'Why?' }]);
    expect(parseQuestions('not json')).toEqual([]);
    expect(participationClosed('2000-01-01T00:00:00Z')).toBe(true);
    expect(participationClosed(null)).toBe(false);
  });
});

describe('profile fields ported from the app', () => {
  test('participants need school and grade; volunteers need a phone', () => {
    expect(formFields('participant', null).filter((f) => f.required).map((f) => f.key)).toEqual(['school', 'grade']);
    expect(formFields('volunteer', 'parent_volunteer').map((f) => f.key)).toEqual(['phone', 'student_id']);
    expect(formFields('volunteer', 'student_volunteer').map((f) => f.key)).toEqual(['phone', 'student_id', 'grade']);
  });

  test('the sign-in gate asks for a missing phone, then a missing grade', () => {
    const base = { profile_setup_complete: true, role: 'volunteer', volunteer_subtype: 'eaf_ambassador' };
    expect(missingGateField({ ...base, details: {} })).toBe('phone');
    expect(missingGateField({ ...base, details: { phone: '555' } })).toBe('grade');
    expect(missingGateField({ ...base, details: { phone: '555', grade: '11' } })).toBeNull();
    expect(missingGateField({ ...base, role: 'participant', details: {} })).toBe('school');
    expect(missingGateField({ ...base, role: 'participant', details: { school: '.' } })).toBe('school');
    expect(missingGateField({ ...base, role: 'participant', details: { school: 'dhs' } })).toBeNull();
    // Spectators give a school too.
    expect(missingGateField({ ...base, role: 'attendee', details: {} })).toBe('school');
    expect(missingGateField({ ...base, role: 'attendee', details: { school: 'Dublin High School' } })).toBeNull();
  });

  test('a school answer has to name a school', () => {
    for (const bad of ['', '.', '-', 'na', 'N/A', 'none', 'x1', undefined, 3]) expect(isRealSchoolName(bad)).toBe(false);
    for (const good of ['Dublin High School', 'dvhs', 'Harker School', 'BASIS']) expect(isRealSchoolName(good)).toBe(true);
  });
});

describe('metrics helpers ported from the app', () => {
  test('schools and grades are counted under one name', () => {
    expect(canonicalSchoolName('dvhs')).toBe('Dougherty Valley High School');
    expect(canonicalSchoolName('  ohlone college ')).toBe('Ohlone College');
    expect(gradeLabel('Junior')).toBe('11');
    expect(gradeLabel('')).toBe('No grade given');
    expect(countBy([['A', '1'], ['A', '1'], ['B', '2']])).toEqual([['A', 1], ['B', 1]]);
    const t = crossTab([['Dublin', 'Tech', '1'], ['Dublin', 'Tech', '1'], ['Dublin', 'Bio', '1']], ['Bio', 'Tech']);
    expect(t.rowTotals.get('Dublin')).toBe(1);
    expect(t.count('Dublin', 'Tech')).toBe(1);
  });
});

describe('summit metrics only count people in a track', () => {
  const data: SummitMetrics = {
    people: [
      { id: 'a', role: 'participant', name: 'Ana', email: null, school: 'Dublin', grade: '10', expertStage: null },
      { id: 'b', role: 'participant', name: 'Ben', email: null, school: 'Emerald', grade: '11', expertStage: null },
      { id: 'e', role: 'expert', name: 'Eve', email: null, school: 'No school given', grade: 'No grade given', expertStage: 'verified' },
      { id: 'w', role: 'expert', name: 'Wes', email: null, school: 'No school given', grade: 'No grade given', expertStage: 'not_verified' },
    ],
    registrations: [
      { userId: 'a', sessionId: 's1', disciplineId: 'tech', disciplineName: 'Tech', type: 'participant' },
      { userId: 'e', sessionId: 's1', disciplineId: 'tech', disciplineName: 'Tech', type: 'expert' },
      { userId: 'e', sessionId: 's2', disciplineId: 'tech', disciplineName: 'Tech', type: 'expert' },
    ],
    testAccountsExcluded: 0,
  };

  test('accounts with no track sign-up are left out, and so are serving experts', () => {
    expect(registeredPeople(data.people, data.registrations).map((p) => p.id)).toEqual(['a']);
  });

  test('experts are counted once and uncovered sessions are listed', () => {
    const s = expertSummary(data, ['s1', 's2', 's3']);
    expect(s).toMatchObject({ accounts: 2, verified: 1, notVerified: 1, serving: 1, signUps: 2, sessionsWithoutExpert: ['s3'] });
    expect(s.byDiscipline).toEqual([['Tech', 1]]);
  });
});

describe('summit metrics roster', () => {
  test('names come from full_name, then email; test-account count is read', () => {
    const m = summitMetricsFrom({
      people: [
        { id: '1', role: 'participant', full_name: ' Zoe ', email: 'z@x.org', expert_stage: null },
        { id: '2', role: 'expert', full_name: '', email: 'e@x.org', expert_stage: 'verified' },
        { id: '3', role: 'participant' },
      ],
      registrations: [],
      test_accounts_excluded: 4,
    });
    expect(m.people.map((p) => [p.name, p.email, p.expertStage])).toEqual([
      ['Zoe', 'z@x.org', null], ['e@x.org', 'e@x.org', 'verified'], ['No name given', null, null],
    ]);
    expect(m.testAccountsExcluded).toBe(4);
  });

  test('roster lists people with their tracks, by name, leaving out people in none', () => {
    const people = [
      { id: 'b', role: 'participant', name: 'bea', email: null, school: 'X', grade: '9', expertStage: null },
      { id: 'a', role: 'participant', name: 'Al', email: null, school: 'X', grade: '9', expertStage: null },
      { id: 'c', role: 'participant', name: 'Cy', email: null, school: 'X', grade: '9', expertStage: null },
    ];
    const regs = [
      { userId: 'b', sessionId: 's1', disciplineId: 't', disciplineName: 'Tech', type: 'spectator' as const },
      { userId: 'a', sessionId: 's1', disciplineId: 't', disciplineName: 'Tech', type: 'participant' as const },
      { userId: 'b', sessionId: 's2', disciplineId: 't', disciplineName: 'Tech', type: 'participant' as const },
    ];
    expect(roster(people, regs).map((e) => [e.person.name, e.registrations.length])).toEqual([['Al', 1], ['bea', 2]]);
    expect(roster(people, regs, { includeUnregistered: true }).map((e) => e.person.name)).toEqual(['Al', 'bea', 'Cy']);
  });
});

describe('attachment links', () => {
  test('only https links open, never javascript:', () => {
    expect(safeAttachmentUrl('javascript:alert(1)', 'Link')).toBeUndefined();
    expect(safeAttachmentUrl('http://example.com/a', 'Link')).toBeUndefined();
    expect(safeAttachmentUrl('https://forms.example.com/a', 'Link')).toBe('https://forms.example.com/a');
  });
});

describe('participationGradeBlock', () => {
  it('lets high schoolers and blank grades participate anywhere', () => {
    for (const g of ['9', '12th', 'Junior', '', null, undefined]) {
      expect(participationGradeBlock(g, false)).toBeNull();
    }
  });

  it('lets 8th graders participate only where the session allows it', () => {
    for (const g of ['8', '8th', 'Eighth grade', 8]) {
      expect(participationGradeBlock(g, false)).toBe('eighth_grade_not_allowed');
      expect(participationGradeBlock(g, undefined)).toBe('eighth_grade_not_allowed');
      expect(participationGradeBlock(g, true)).toBeNull();
    }
  });

  it('keeps younger students to spectating, even where 8th graders are allowed', () => {
    expect(participationGradeBlock('7', true)).toBe('middle_school_not_allowed');
    expect(participationGradeBlock('6th', false)).toBe('middle_school_not_allowed');
  });

  it("reads the server's refusal", () => {
    expect(gradeBlockFromError('eighth_grade_not_allowed')).toBe('eighth_grade_not_allowed');
    expect(gradeBlockFromError('middle_school_not_allowed')).toBe('middle_school_not_allowed');
    expect(gradeBlockFromError('registration_closed')).toBeNull();
  });
});

describe('tracks that ask fewer questions', () => {
  const q = [{ id: 'q1', prompt: 'Why this track?' }];
  test('questions switched off asks nothing, whatever else is set', () => {
    expect(registrationAsksAnything({ askQuestions: false, maxTeamSize: 4, questions: q })).toBe(false);
    expect(registrationAsksAnything({ askQuestions: false }, true)).toBe(false);
  });
  test('defaults still open the form', () => {
    expect(registrationAsksAnything({})).toBe(true);
    expect(registrationAsksAnything({ maxTeamSize: 1 })).toBe(true);
  });
  test('no project name still asks solo or team where teams are allowed', () => {
    expect(registrationAsksAnything({ askProjectName: false, maxTeamSize: 4 })).toBe(true);
  });
  test('solo only with no project name and no own questions asks nothing', () => {
    expect(registrationAsksAnything({ askProjectName: false, maxTeamSize: 1 })).toBe(false);
    expect(registrationAsksAnything({ askProjectName: false, maxTeamSize: 1, questions: q })).toBe(true);
    // Someone on a team from before can still choose to stay or go solo.
    expect(registrationAsksAnything({ askProjectName: false, maxTeamSize: 1 }, true)).toBe(true);
  });
});
