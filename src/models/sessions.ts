import type { SessionPageBlock, SessionQuestion } from './registration';

// Ported from the Annual Summit App prototype's Session type + SESSIONS data
// (src/app/App.tsx). `duration`, `description`, `room`, `spectatorCap`, and
// `spectators` are only needed by the Schedule builder — Featured Sessions
// (the Dashboard preview) only reads the rest.

export interface Session {
  id: string;
  title: string;
  speaker: string;
  time: string;
  location: string;
  /** A UserDiscipline `name` key, or 'keynote' for the emerald keynote pill. */
  track: string;
  /** The track within that verse (a name from tracks.ts), e.g. 'Genetics'. */
  trackName?: string;
  duration: string;
  description: string;
  capacity: number;
  enrolled: number;
  expertCapacity: number;
  expertsEnrolled: number;
  spectatorCap: number;
  spectators: number;
  /** Volunteers who can sign up to help run it, and how many have. */
  volunteerCapacity: number;
  volunteersEnrolled: number;
  /** Letter used to look up walking time between rooms; see WALKING_TIME. */
  room: string;
  // The rest come from the shared database (sessions_with_counts) and are
  // missing on the bundled sample sessions.
  /** The discipline's display name. */
  disciplineName?: string;
  /** Start and end as the database stores them: 24-hour "HH:mm". */
  start?: string;
  end?: string;
  /** Questions a participant answers when joining. */
  questions?: SessionQuestion[];
  /** The largest team allowed; 1 means solo only. */
  maxTeamSize?: number;
  /** The editors' wording of the project question, or null for the default. */
  customProjectPrompt?: string | null;
  /** When registering to participate closes (ISO), or null for no deadline. */
  participantDeadline?: string | null;
  /** Spectate only (fireside chats, panels): nobody can register to participate. */
  spectateOnly?: boolean;
  /** TechVerse's two exhibits: a team there can add another track at the same time (models/exhibitTeams.ts). */
  teamExhibit?: boolean;
  /** Whether 8th graders may participate (anyone may spectate). Off unless the leads tick it. */
  allowEighthGraders?: boolean;
  /** Whether participants answer anything when registering. On unless the editors switch it off. */
  askQuestions?: boolean;
  /** Whether the project question is asked. On unless the editors switch it off. */
  askProjectName?: boolean;
  pageBlocks?: SessionPageBlock[];
  heroImageUrl?: string | null;
  /** The room from the rooms catalog, or null for none. Only organizers set it. */
  roomId?: string | null;
}

/**
 * Whether the site shows session rooms. On since Dec 10, 2026: the session
 * page shows the room and lists show it, or "Room TBD" for a track without
 * one. Set it to false to hide them all again. Only organizers set a track's
 * room, in the track editor, either way.
 */
export const SESSION_ROOMS_ENABLED = true;

/** Where a session is, for lists: its room, or "Room TBD" without one or while rooms are hidden. */
export function sessionPlace(s: Pick<Session, 'location'>): string {
  return (SESSION_ROOMS_ENABLED && s.location?.trim()) || 'Room TBD';
}

/** The parts of a line that have text, joined with " · ". */
export function joinParts(...parts: (string | null | undefined)[]): string {
  return parts.filter((p) => p && p.trim()).join(' · ');
}

export const TIME_SLOTS = [
  '9:00 AM',
  '11:00 AM',
  '1:00 PM',
  '2:30 PM',
  '3:45 PM',
  '5:00 PM',
];

/** Minutes to walk between rooms; only pairs worth warning about are listed. */
export const WALKING_TIME: Record<string, Record<string, number>> = {
  A: { B: 3, C: 5, D: 4, E: 6, F: 7, G: 5, H: 8, I: 6, J: 4 },
  B: { A: 3, C: 4, D: 3, E: 5, F: 6, G: 4, H: 7, I: 5, J: 3 },
  C: { A: 5, B: 4, D: 2, E: 3, F: 8, G: 3, H: 9, I: 4, J: 6 },
};

type SessionDraft = Omit<Session, 'volunteerCapacity' | 'volunteersEnrolled'>;

const SESSION_DRAFTS: SessionDraft[] = [
  {
    id: 's1',
    title: 'Opening Keynote: Innovate, Imagine, Impact',
    speaker: 'Marcus Chen & Elena Rodriguez',
    time: '9:00 AM',
    location: 'Main Hall A',
    room: 'A',
    track: 'keynote',
    duration: '60 min',
    description:
      'Summit directors open the day and talk about what students can build.',
    capacity: 300,
    enrolled: 212,
    expertCapacity: 3,
    expertsEnrolled: 2,
    spectatorCap: 0,
    spectators: 0,
  },
  {
    id: 's2',
    title: 'AI & Machine Learning Foundations',
    speaker: 'TechVerse Faculty Lead',
    time: '11:00 AM',
    location: 'Computer Lab',
    room: 'C',
    track: 'techverse',
    trackName: 'AI Playground',
    duration: '75 min',
    description:
      'Hands-on intro to ML concepts with live demos and beginner coding exercises.',
    capacity: 30,
    enrolled: 28,
    expertCapacity: 3,
    expertsEnrolled: 3,
    spectatorCap: 10,
    spectators: 4,
  },
  {
    id: 's3',
    title: 'Climate Solutions by Students',
    speaker: 'BioSphere Panel',
    time: '11:00 AM',
    location: 'Room 204',
    room: 'D',
    track: 'biosphere',
    trackName: 'Presentations',
    duration: '60 min',
    description:
      'Student researchers present local environmental projects.',
    capacity: 40,
    enrolled: 31,
    expertCapacity: 3,
    expertsEnrolled: 1,
    spectatorCap: 15,
    spectators: 7,
  },
  {
    id: 's4',
    title: 'Visual Storytelling & Brand Design',
    speaker: 'ImagineX Studio Lead',
    time: '11:00 AM',
    location: 'Design Studio',
    room: 'E',
    track: 'imaginex',
    trackName: 'Art',
    duration: '90 min',
    description:
      'Workshop on visual identity, layout, and communicating ideas through design.',
    capacity: 24,
    enrolled: 24,
    expertCapacity: 3,
    expertsEnrolled: 3,
    spectatorCap: 8,
    spectators: 2,
  },
  {
    id: 's5',
    title: 'Rocket Science & Space Exploration',
    speaker: 'NovaSphere Volunteers',
    time: '1:00 PM',
    location: 'Science Wing',
    room: 'F',
    track: 'novasphere',
    trackName: 'Core Science',
    duration: '60 min',
    description:
      'Orbital mechanics, and the model rockets students have built.',
    capacity: 30,
    enrolled: 18,
    expertCapacity: 3,
    expertsEnrolled: 2,
    spectatorCap: 12,
    spectators: 3,
  },
  {
    id: 's6',
    title: 'Pitch Your Idea: Startup Studio',
    speaker: 'VentureVerse Coaches',
    time: '1:00 PM',
    location: 'Innovation Hub',
    room: 'G',
    track: 'ventureverse',
    trackName: 'Entrepreneurship',
    duration: '90 min',
    description:
      'Students present business ideas to a panel of volunteers and get feedback on the spot.',
    capacity: 20,
    enrolled: 17,
    expertCapacity: 3,
    expertsEnrolled: 3,
    spectatorCap: 20,
    spectators: 11,
  },
  {
    id: 's7',
    title: 'Mock Legislature & Policy Debate',
    speaker: 'CivicVerse Facilitators',
    time: '1:00 PM',
    location: 'Room 108',
    room: 'B',
    track: 'civicverse',
    trackName: 'Law & Rights',
    duration: '75 min',
    description: 'Simulate the legislative process by debating real policy proposals.',
    capacity: 35,
    enrolled: 22,
    expertCapacity: 3,
    expertsEnrolled: 3,
    spectatorCap: 15,
    spectators: 6,
  },
  {
    id: 's8',
    title: 'Cybersecurity & Ethical Hacking',
    speaker: 'TechVerse Faculty Lead',
    time: '2:30 PM',
    location: 'Computer Lab',
    room: 'C',
    track: 'techverse',
    trackName: 'Computer Science',
    duration: '60 min',
    description:
      'Explore how vulnerabilities are found and patched, and the ethics behind disclosure.',
    capacity: 30,
    enrolled: 26,
    expertCapacity: 3,
    expertsEnrolled: 3,
    spectatorCap: 8,
    spectators: 8,
  },
  {
    id: 's9',
    title: 'Genetics, CRISPR & Bioethics',
    speaker: 'BioSphere Faculty Lead',
    time: '2:30 PM',
    location: 'Bio Lab',
    room: 'H',
    track: 'biosphere',
    trackName: 'Genetics',
    duration: '60 min',
    description:
      'Gene editing, and the moral questions it raises for scientists.',
    capacity: 28,
    enrolled: 15,
    expertCapacity: 3,
    expertsEnrolled: 2,
    spectatorCap: 10,
    spectators: 2,
  },
  {
    id: 's10',
    title: 'Film & Podcast Production Lab',
    speaker: 'ImagineX Media Team',
    time: '2:30 PM',
    location: 'Media Lab',
    room: 'I',
    track: 'imaginex',
    trackName: 'Art',
    duration: '60 min',
    description:
      'Record, edit, and produce a short segment using professional studio equipment.',
    capacity: 20,
    enrolled: 20,
    expertCapacity: 3,
    expertsEnrolled: 3,
    spectatorCap: 5,
    spectators: 5,
  },
  {
    id: 's11',
    title: 'Financial Literacy & Investing 101',
    speaker: 'VentureVerse Coaches',
    time: '3:45 PM',
    location: 'Innovation Hub',
    room: 'G',
    track: 'ventureverse',
    trackName: 'Entrepreneurship',
    duration: '60 min',
    description:
      'Stocks, compound interest, and personal finance: tools every student should know.',
    capacity: 35,
    enrolled: 19,
    expertCapacity: 3,
    expertsEnrolled: 2,
    spectatorCap: 20,
    spectators: 4,
  },
  {
    id: 's12',
    title: 'Community Leadership & Civic Action',
    speaker: 'CivicVerse Panel',
    time: '3:45 PM',
    location: 'Courtyard Stage',
    room: 'J',
    track: 'civicverse',
    trackName: 'Civic Engagement',
    duration: '60 min',
    description:
      'Local student leaders discuss how to organize and create change in Dublin.',
    capacity: 60,
    enrolled: 34,
    expertCapacity: 3,
    expertsEnrolled: 3,
    spectatorCap: 40,
    spectators: 12,
  },
  {
    id: 's14',
    title: 'Engineering Design Showcase',
    speaker: 'TechVerse Engineering Mentors',
    time: '11:00 AM',
    location: 'Engineering Lab',
    room: 'K',
    track: 'techverse',
    trackName: 'Engineering',
    duration: '60 min',
    description:
      'Show a prototype or build log and talk through your design choices with working engineers.',
    capacity: 30,
    enrolled: 19,
    expertCapacity: 3,
    expertsEnrolled: 1,
    spectatorCap: 25,
    spectators: 9,
  },
  {
    id: 's15',
    title: 'CADathon: Design to a Brief',
    speaker: 'TechVerse Engineering Mentors',
    time: '1:00 PM',
    location: 'Engineering Lab',
    room: 'K',
    track: 'techverse',
    trackName: 'CADathon',
    duration: '90 min',
    description:
      'Model a part to a design brief, solo or in a team, then present it for expert feedback.',
    capacity: 24,
    enrolled: 17,
    expertCapacity: 2,
    expertsEnrolled: 1,
    spectatorCap: 10,
    spectators: 3,
  },
  {
    id: 's16',
    title: 'Robothon: Build and Program',
    speaker: 'TechVerse Robotics Mentors',
    time: '3:45 PM',
    location: 'Robotics Lab',
    room: 'M',
    track: 'techverse',
    trackName: 'Robothon',
    duration: '75 min',
    description:
      'Build, wire, and program a robot in a team to take on a task by the end of the session.',
    capacity: 24,
    enrolled: 22,
    expertCapacity: 2,
    expertsEnrolled: 2,
    spectatorCap: 15,
    spectators: 8,
  },
  {
    id: 's17',
    title: 'Product Design Sprint',
    speaker: 'TechVerse Design Mentors',
    time: '2:30 PM',
    location: 'Design Studio',
    room: 'E',
    track: 'techverse',
    trackName: 'Product Design',
    duration: '60 min',
    description:
      'Go from a user need to a sketch and a quick prototype, then test it with other attendees.',
    capacity: 30,
    enrolled: 14,
    expertCapacity: 3,
    expertsEnrolled: 1,
    spectatorCap: 10,
    spectators: 2,
  },
  {
    id: 's18',
    title: 'Psychology of Decision-Making',
    speaker: 'BioSphere Faculty Lead',
    time: '1:00 PM',
    location: 'Room 204',
    room: 'D',
    track: 'biosphere',
    trackName: 'Psychology',
    duration: '60 min',
    description:
      'How people make choices, how researchers study it, and how to design a study of your own.',
    capacity: 35,
    enrolled: 21,
    expertCapacity: 3,
    expertsEnrolled: 2,
    spectatorCap: 20,
    spectators: 6,
  },
  {
    id: 's19',
    title: 'Health Sciences: Medicine & Public Health',
    speaker: 'BioSphere Panel',
    time: '3:45 PM',
    location: 'Bio Lab',
    room: 'H',
    track: 'biosphere',
    trackName: 'Health Sciences',
    duration: '60 min',
    description:
      'Present health research or explore a public health problem with doctors and researchers.',
    capacity: 35,
    enrolled: 26,
    expertCapacity: 3,
    expertsEnrolled: 2,
    spectatorCap: 20,
    spectators: 11,
  },
  {
    id: 's20',
    title: 'Climate Change & Sustainability Lab',
    speaker: 'NovaSphere Faculty Lead',
    time: '11:00 AM',
    location: 'Science Wing',
    room: 'F',
    track: 'novasphere',
    trackName: 'Climate Change & Sustainability',
    duration: '75 min',
    description:
      'Work with real climate data and pitch a sustainability fix for your school or city.',
    capacity: 30,
    enrolled: 24,
    expertCapacity: 3,
    expertsEnrolled: 2,
    spectatorCap: 15,
    spectators: 7,
  },
  {
    id: 's21',
    title: "Writers' Workshop: Stories & Poetry",
    speaker: 'ImagineX Faculty Lead',
    time: '1:00 PM',
    location: 'Library',
    room: 'N',
    track: 'imaginex',
    trackName: 'Literature',
    duration: '60 min',
    description:
      'Share a story, poem, or essay, and get notes on craft from published writers.',
    capacity: 25,
    enrolled: 12,
    expertCapacity: 2,
    expertsEnrolled: 1,
    spectatorCap: 15,
    spectators: 4,
  },
  {
    id: 's22',
    title: 'Music: Compose, Perform, Produce',
    speaker: 'ImagineX Music Mentors',
    time: '3:45 PM',
    location: 'Music Room',
    room: 'O',
    track: 'imaginex',
    trackName: 'Music',
    duration: '60 min',
    description:
      'Perform, play a recording, or share a production, and talk process with working musicians.',
    capacity: 25,
    enrolled: 20,
    expertCapacity: 2,
    expertsEnrolled: 1,
    spectatorCap: 30,
    spectators: 18,
  },
  {
    id: 's23',
    title: 'Culinary Science Kitchen',
    speaker: 'ImagineX Culinary Mentors',
    time: '11:00 AM',
    location: 'Culinary Room',
    room: 'P',
    track: 'imaginex',
    trackName: 'Culinary',
    duration: '75 min',
    description:
      'The science behind cooking techniques, hands-on, with a dish to present at the end.',
    capacity: 20,
    enrolled: 18,
    expertCapacity: 2,
    expertsEnrolled: 2,
    spectatorCap: 0,
    spectators: 0,
  },
  {
    id: 's24',
    title: 'Marketing: Build a Brand Campaign',
    speaker: 'VentureVerse Panel',
    time: '2:30 PM',
    location: 'Innovation Hub',
    room: 'G',
    track: 'ventureverse',
    trackName: 'Marketing',
    duration: '60 min',
    description:
      'Plan a launch campaign in a team and present it to marketers for feedback.',
    capacity: 40,
    enrolled: 23,
    expertCapacity: 3,
    expertsEnrolled: 1,
    spectatorCap: 20,
    spectators: 5,
  },
  {
    id: 's25',
    title: 'Mock Trial: Courtroom Workshop',
    speaker: 'CivicVerse Legal Mentors',
    time: '2:30 PM',
    location: 'Room 108',
    room: 'B',
    track: 'civicverse',
    trackName: 'Mock Trial',
    duration: '90 min',
    description:
      'Argue a case as attorneys and witnesses, with feedback from lawyers and judges.',
    capacity: 30,
    enrolled: 27,
    expertCapacity: 3,
    expertsEnrolled: 3,
    spectatorCap: 40,
    spectators: 22,
  },
  {
    id: 's13',
    title: 'Closing Session',
    speaker: 'Marcus Chen & Elena Rodriguez',
    time: '5:00 PM',
    location: 'Main Hall A',
    room: 'A',
    track: 'keynote',
    duration: '45 min',
    description:
      'Everyone back together to share work from all six disciplines.',
    capacity: 300,
    enrolled: 198,
    expertCapacity: 3,
    expertsEnrolled: 1,
    spectatorCap: 0,
    spectators: 0,
  },
];

/**
 * The sessions: the bundled sample list until the database's loads (the live
 * store; see services/summitContent.ts). Two volunteer spots each by default.
 */
export const MOCK_SESSIONS: Session[] = SESSION_DRAFTS.map((s) => ({
  volunteerCapacity: 2,
  volunteersEnrolled: 0,
  ...s,
}));
