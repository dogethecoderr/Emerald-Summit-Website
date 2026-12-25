// What Archie asks at sign-up. The words live in one place for the app and the
// website: the archie_questions table (app repo, supabase/archie_questions.sql),
// edited in Supabase → Table Editor. This is the copy used when the table
// can't be read or a row is missing; the app keeps the same one in
// lib/models/archie_questions.dart.
import type { ProfileField } from './profileFields';

export const ARCHIE_QUESTIONS = {
  name: "Hi there! Let's get your experience for the Emerald Summit '27 started. What is your full name?",
  name_expert: "Hi there. Thank you for choosing to serve as an expert for the Emerald Summit '27. Let's get your experience started. What is your full name?",
  greeting: 'Hi {name}!',
  /** Only the app asks this: here the role is picked before sign-in. */
  role: 'How are you joining the Summit?',
  school: 'Which school do you go to?',
  school_spectator: "Which school is your student at? If you're a student, pick your own.",
  grade: 'What grade are you in?',
  parent_name: "Since you're in 8th grade, we need a parent or guardian's details. What is their full name?",
  parent_phone: "What's their mobile number? Organizers use it to reach them about you.",
  parent_email: "What's their email address?",
  phone_required: "What's your mobile number? Organizers use it on Summit day.",
  phone_optional: 'Want to add a mobile number? It is optional.',
  title: "What's your job title?",
  company: 'Where do you work?',
  expertise: "What's your area of expertise?",
  bio: 'Tell students about yourself. Please enter your bio.',
  photo: "Add a headshot so students can recognize you. You can skip this and add one later in the 'Edit profile' section.",
};

export type ArchieQuestions = typeof ARCHIE_QUESTIONS;

const isId = (id: unknown): id is keyof ArchieQuestions => Object.keys(ARCHIE_QUESTIONS).includes(id as string);

/** The table's rows over the built-in words. Blank and unknown rows are left out. */
export function mergeQuestions(rows: { id: unknown; question: unknown }[]): ArchieQuestions {
  const out: ArchieQuestions = { ...ARCHIE_QUESTIONS };
  for (const { id, question } of rows) {
    if (isId(id) && typeof question === 'string' && question.trim()) out[id] = question.trim();
  }
  return out;
}

export function nameQuestion(q: ArchieQuestions, role: string | undefined): string {
  return role === 'expert' ? q.name_expert : q.name;
}

export function fieldQuestion(q: ArchieQuestions, field: ProfileField, role: string | undefined): string {
  const id = field.key === 'school' && role === 'attendee' ? 'school_spectator'
    : field.key === 'phone' ? (field.required ? 'phone_required' : 'phone_optional')
    : field.key;
  return isId(id) ? q[id] : field.label;
}
