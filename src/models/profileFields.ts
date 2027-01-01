// The sign-up questions each role answers, ported from the app's
// SummitRoleX.onboardingFields (lib/models/user_profile.dart). Answers land in
// profiles.details under each field's key, exactly like the app.
// Website role names: 'attendee' is the app's parentSpectator.
import { gradeLabel } from './metrics';
import { matchTriValleySchool } from './schools';

export interface ProfileField {
  key: string;
  label: string;
  required?: boolean;
  hint?: string;
  helper?: string;
  /** More than one line, for a sentence-long answer. */
  multiline?: boolean;
  type?: 'text' | 'tel' | 'digits' | 'email';
  /** The Tri-Valley school dropdown with an "Other" box. */
  schoolPicker?: boolean;
  /** A participant's grade: a dropdown of 8th to 12th grade, saved as "8" to "12". */
  gradePicker?: boolean;
}

/** The grades a participant can pick. */
export const PARTICIPANT_GRADES = ['8', '9', '10', '11', '12'] as const;

/** "8th grade" … "12th grade". */
export function gradeOptionLabel(grade: string): string {
  return `${grade}th grade`;
}

const PHONE_NOTE = 'Summit organizers will use it to contact you the day of the Summit. It will never be shown publicly.';
const VOLUNTEER_PHONE_NOTE = 'Your phone number will be visible to other volunteers the day of for communication with them.';
const ADMIN_PHONE_NOTE = 'Your phone number will be visible to volunteers and other organizers the day of for communication with them.';
const GRADE_NOTE = 'Goes on your volunteer hours record.';
const STUDENT_GRADE_NOTE = '8th graders can participate in workshops and spectate any tracks. Middle schoolers must come with an adult.';
/** Shown to parents and spectators when they sign up. */
export const SPECTATOR_AGES_NOTE = 'Curious minds of all ages are welcome. Middle schoolers and younger need a parent with them.';

export const EXPERT_BIO_HINTS = [
  'I am a freelance graphic designer who builds brand identities for startups',
  'I am a robotics engineer who designs warehouse automation systems',
  'I am a biology researcher studying how coral reefs recover from bleaching',
  'I am a software developer who builds apps for local nonprofits',
  'I am a civil engineer who plans bike-friendly city streets',
];

const PARENT_NOTE = 'Only Summit organizers and the volunteers running your tracks can see it.';

/** Asked right after the grade when a participant is in 8th grade. */
export const PARENT_FIELDS: ProfileField[] = [
  { key: 'parent_name', label: "Parent or guardian's name", required: true, hint: 'Their full name', helper: PARENT_NOTE },
  { key: 'parent_phone', label: "Parent or guardian's mobile number", required: true, hint: 'e.g. 9255550100', helper: PARENT_NOTE, type: 'tel' },
  { key: 'parent_email', label: "Parent or guardian's email", required: true, hint: 'e.g. parent@example.com', helper: PARENT_NOTE, type: 'email' },
];

/** `fields`, plus the parent questions after the grade when the grade given is 8th. */
export function askedFields(fields: ProfileField[], grade: string | undefined): ProfileField[] {
  const at = fields.findIndex((f) => f.gradePicker);
  if (at < 0 || gradeLabel(grade) !== '8') return fields;
  return [...fields.slice(0, at + 1), ...PARENT_FIELDS, ...fields.slice(at + 1)];
}

/**
 * The answers to save for the asked `fields`. Parent details left from when
 * someone was in 8th grade are cleared once they are not asked for.
 */
export function answersToSave(fields: ProfileField[], answers: Record<string, string>): Record<string, string> {
  const out = Object.fromEntries(fields.map((f) => [f.key, answers[f.key] ?? '']));
  for (const { key } of PARENT_FIELDS) if (!(key in out) && answers[key]) out[key] = '';
  return out;
}

/** Why a parent's number or email can't be right, or null. */
export function parentProblem(field: ProfileField, value: string | undefined): string | null {
  const v = (value ?? '').trim();
  if (field.key === 'parent_phone' && v.length !== 10) return "Enter your parent or guardian's 10-digit mobile number.";
  if (field.key === 'parent_email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return "Enter your parent or guardian's email address.";
  return null;
}

/** The grade question for student volunteers and EAF ambassadors. */
export const VOLUNTEER_GRADE_FIELD: ProfileField = {
  key: 'grade', label: 'Grade', required: true, hint: 'e.g. 11', helper: GRADE_NOTE, type: 'digits',
};

export function onboardingFields(role: string | undefined): ProfileField[] {
  switch (role) {
    case 'volunteer':
    case 'ambassador':
      return [
        { key: 'phone', label: 'Mobile number', required: true, hint: 'For day-of coordination', helper: VOLUNTEER_PHONE_NOTE, type: 'tel' },
      ];
    case 'expert':
      return [
        { key: 'title', label: 'Job title', required: true, hint: 'e.g. Senior Robotics Engineer' },
        { key: 'company', label: 'Company or organization', required: true, hint: 'e.g. Lawrence Livermore National Laboratory' },
        { key: 'expertise', label: 'Area of expertise', required: true, hint: 'e.g. Robotics, Bioengineering' },
        { key: 'bio', label: 'Bio', required: true, multiline: true, hint: EXPERT_BIO_HINTS[0] },
        { key: 'phone', label: 'Mobile number (optional)', helper: PHONE_NOTE, type: 'tel' },
      ];
    case 'attendee':
      return [
        { key: 'school', label: 'School', required: true, helper: "For a parent, your student's school.", schoolPicker: true },
      ];
    case 'admin':
      return [
        { key: 'phone', label: 'Mobile number', required: true, hint: 'For day-of coordination', helper: ADMIN_PHONE_NOTE, type: 'tel' },
        { key: 'grade', label: 'Grade (optional)', hint: 'e.g. 12', helper: GRADE_NOTE, type: 'digits' },
      ];
    default:
      return [
        { key: 'school', label: 'School', required: true, schoolPicker: true },
        { key: 'grade', label: 'Grade', required: true, helper: STUDENT_GRADE_NOTE, gradePicker: true },
        { key: 'phone', label: 'Mobile number (optional)', helper: PHONE_NOTE, type: 'tel' },
      ];
  }
}

/** Student volunteers and EAF ambassadors must give a grade; parent volunteers don't. */
export function roleNeedsGrade(role: string | undefined, subtype: string | null | undefined): boolean {
  return (role === 'volunteer' || role === 'ambassador')
    && (subtype === 'student_volunteer' || subtype === 'eaf_ambassador');
}

/** The fields an account fills in: its role's, plus the volunteer grade when needed. */
export function formFields(role: string | undefined, subtype: string | null | undefined): ProfileField[] {
  const fields = onboardingFields(role);
  return roleNeedsGrade(role, subtype) && !fields.some((f) => f.key === 'grade')
    ? [...fields, VOLUNTEER_GRADE_FIELD]
    : fields;
}

export function requiresPhone(role: string | undefined): boolean {
  return role === 'volunteer' || role === 'ambassador' || role === 'admin';
}

type DetailsProfile = {
  role?: string;
  volunteer_subtype?: string | null;
  profile_setup_complete?: boolean;
  details?: Record<string, unknown> | null;
} | null | undefined;

const blank = (v: unknown) => v == null || String(v).trim() === '';

/**
 * What the app's auth gate still asks a signed-in account for: a phone for
 * volunteers and admins, a grade for student volunteers and EAF ambassadors,
 * and a real school for participants and spectators (accounts from before
 * school was required, or with "." typed in Other). Null when nothing is missing.
 */
export function missingGateField(profile: DetailsProfile): 'phone' | 'grade' | 'school' | null {
  if (!profile || profile.profile_setup_complete !== true) return null;
  const details = profile.details ?? {};
  if (requiresPhone(profile.role) && blank(details.phone)) return 'phone';
  if (roleNeedsGrade(profile.role, profile.volunteer_subtype) && blank(details.grade)) return 'grade';
  if ((profile.role === 'participant' || profile.role === 'attendee') && !isRealSchoolName(details.school)) return 'school';
  return null;
}

// Answers people type in the "Other" box to get past it.
const NOT_A_SCHOOL = new Set(['none', 'na', 'n/a', 'no', 'nope', 'noschool', 'nothing', 'idk', 'null', 'nil', 'school', 'other', 'test', 'asdf']);

/**
 * Whether a school answer names a school: a listed one, or a typed name with
 * at least 3 characters, 2 of them letters, that is not "none", "n/a" and the
 * like. Rejects ".", "-" and blanks.
 */
export function isRealSchoolName(raw: unknown): boolean {
  if (typeof raw !== 'string') return false;
  const s = raw.trim();
  if (matchTriValleySchool(s)) return true;
  const letters = s.match(/\p{L}/gu)?.length ?? 0;
  return s.length >= 3 && letters >= 2 && !NOT_A_SCHOOL.has(s.toLowerCase().replace(/[.\s]/g, ''));
}

/**
 * A `profiles.details` key's label for the roster, as the app's
 * roster_person_sheet.dart finds it: the first role's sign-up field with that
 * key, minus "(optional)"; an unknown key reads as words ("t_shirt" →
 * "T shirt").
 */
export function detailLabel(key: string): string {
  if (key === 'linkedin_url') return 'LinkedIn';
  for (const role of ['participant', 'expert', 'volunteer', 'ambassador', 'attendee', 'admin']) {
    const field = onboardingFields(role).find((f) => f.key === key);
    if (field) return field.label.replace(' (optional)', '');
  }
  const words = key.replace(/_/g, ' ');
  return words ? words[0].toUpperCase() + words.slice(1) : key;
}
