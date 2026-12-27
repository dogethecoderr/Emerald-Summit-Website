// The "EAF over the years" page (src/pages/PastSummitsPage.tsx) and the landing
// page's past years: what happened at each Summit, with its photos, and what was
// being built around it. Sources, checked Dec 22 to 25, 2026: the Summits' dates,
// numbers and keynotes are EAF's own pages and Vision document (Summit '26's 8
// schools: the organizers, replacing the published 6; its sign-ups number was
// taken off this page and the FAQ on Dec 25, 2026). EAF's second year is "Last
// year's achievements" on ehsacademics.org. The campus dates are Dublin
// Unified's, as reported by Patch, Pleasanton Weekly and IMEG (the school's
// structural engineer). Everything else is what the photos show.
import type { CampusStop } from '../landing/campusScene';
import type { HungWords } from '../landing/campus/hang';
import type { Story, StorySlide } from '../landing/StoryViewer';
import { SUMMIT_DATE_LABEL } from './summitFacts';

export const PAST_SUMMITS_PATH = '/past-summits';
/** What the page is called, in the nav too. */
export const YEARS_TITLE = 'EAF over the years';

export interface SummitYear {
  stop: CampusStop;
  when: string;
  title: string;
  text: string;
  keynote: string;
  facts: [string, string][];
}

export const SUMMIT_25: SummitYear = {
  stop: 'summit25',
  when: 'April 19, 2025',
  title: 'Emerald Summit ’25',
  text: 'The first Summit, planned and run by students in the school’s first year.',
  keynote: 'Sabeer Bhatia, co-founder of Hotmail',
  facts: [['325', 'participants'], ['6', 'high schools'], ['35+', 'experts'], ['20', 'tracks']],
};

export const SUMMIT_26: SummitYear = {
  stop: 'summit26',
  when: 'March 7, 2026',
  title: 'Emerald Summit ’26',
  text: 'The second Summit, and the first with six disciplines.',
  keynote: 'Dr. Bernard Kress, XR engineering executive at Google',
  facts: [['8', 'schools'], ['30+', 'experts'], ['20+', 'tracks']],
};

export type Year = '2024' | '’25' | '’26' | '’27';

export interface Chapter {
  /** The same names as TOUR_STOPS in src/landing/campus/tour.ts. */
  stop: string;
  /** Set on the first chapter of a year, for the jump links. */
  year?: Year;
  when?: string;
  title: string;
  text: string;
  /** A whole Summit: its card is bigger and has figures. */
  summit?: SummitYear;
  /** A short word about the building work. */
  aside?: boolean;
  /** The first few stand along the way (`places` in campus/tour.ts says how many); the popup has them all. */
  photos?: StorySlide[];
  /** Painted on boards instead, where there is no photo. */
  boards?: HungWords[];
}

/** A photo in public/past-summits. Name tags are blurred in all of them, and none shows a student's full name. */
const photo = (year: 25 | 26, name: string, headline: string, alt: string, [width, height]: [number, number], more: Partial<StorySlide> = {}): StorySlide => ({
  photo: { src: `/past-summits/${year}/${name}.jpg`, alt, width, height },
  headline,
  ...more,
});
const WIDE: [number, number] = [1400, 932];
const FULL: [number, number] = [1400, 1050];

export const CHAPTERS: Chapter[] = [
  {
    stop: 'opens',
    year: '2024',
    when: 'August 2024',
    title: 'A new campus, and a foundation',
    text: 'Emerald High opened its new campus with one tower and a gym. The Emerald High School Academic Foundation (EAF) began that same school year, and by spring it had a Summit.',
  },
  {
    stop: 'arrive25',
    year: '’25',
    when: SUMMIT_25.when,
    title: SUMMIT_25.title,
    text: SUMMIT_25.text,
    summit: SUMMIT_25,
    photos: [
      photo(25, 'letters', 'At the front entrance', 'Lit EHS letters and green balloons at the Emerald High entrance', WIDE),
      photo(25, 'photo-wall', 'First stop: the photo wall', 'Three guests in front of a green Emerald High backdrop', [900, 1200], { focus: '50% 45%' }),
      photo(25, 'lobby', 'Organizers and guests', 'Eleven organizers and guests lined up in the school lobby', [1200, 900]),
    ],
  },
  {
    stop: 'gym25',
    when: 'In the gym',
    title: 'Sabeer Bhatia’s keynote',
    text: 'The co-founder of Hotmail spoke from the gym floor, then pulled up a chair and took questions from students.',
    photos: [
      photo(25, 'speaker', 'Sabeer Bhatia takes the floor', 'The keynote speaker, from behind, facing people in the bleachers', WIDE, { focus: '35% 50%' }),
      photo(25, 'bleachers', '325 people came', 'Students and families fill the gym bleachers', WIDE, { focus: '60% 50%' }),
      photo(25, 'interview', 'One on one, mid-court', 'The keynote speaker and a student with microphones, on chairs facing each other', WIDE),
      photo(25, 'question', 'Students asked the questions', 'A student with a microphone asks a question while another listens', WIDE, { focus: '45% 50%' }),
      photo(25, 'lineup', 'Student hosts on the gym floor', 'Student organizers lined up across the gym floor under the screen', FULL),
      photo(25, 'with-students', 'A photo to take home', 'Three students smile beside the keynote speaker for a photo', WIDE, { focus: '45% 50%' }),
      photo(25, 'everyone', 'Everybody up', 'Everyone in the bleachers stands and moves along with a student leader', WIDE),
      photo(25, 'flowers', 'A thank-you from the hosts', 'A student host hands the keynote speaker a bouquet', [1120, 1400], { focus: '55% 40%' }),
    ],
  },
  {
    stop: 'show25',
    when: 'The same day',
    title: 'Students show their work',
    text: 'A competition robot, a chair designed from scratch, startup pitches and a stock market game. All of it next door to a second tower that was still going up.',
    photos: [
      photo(25, 'robot', 'Robotics team 9125', 'Students gather around a robot they built', WIDE, { focus: '40% 50%' }),
      photo(25, 'chair', 'From cardboard to chair', 'A student points to photos on her chair design poster while another student listens', WIDE, { focus: '55% 50%' }),
      photo(25, 'bitewise', 'The BiteWise pitch', 'A team presents BiteWise, a nutrition idea', FULL, { focus: '45% 50%' }),
      photo(25, 'hoodie', 'The Mechanical Magicians', 'The back of a robotics team hoodie that reads Mechanical Magicians 9125', WIDE),
      photo(25, 'venture-panel', 'Business panel', 'Five panelists on stage under a slide that reads Emerald Summit ’25 VentureVerse', FULL),
      photo(25, 'robot-team', 'How it works', 'Two robotics students explain their robot to a visitor', WIDE, { focus: '45% 50%' }),
      photo(25, 'audience', 'In the front rows', 'Adults and students listen from curved rows of desks', FULL),
      photo(25, 'wounds', 'Pitching a better bandage', 'Two students present the problem of untreated wounds', FULL, { focus: '60% 50%' }),
      photo(25, 'ranking', 'Stock Market Challenge results', 'A final ranking on a screen, with first place at $2,194,177.02', FULL),
    ],
  },
  {
    stop: 'tower',
    when: 'July 24, 2025',
    title: 'The school grows',
    text: 'The second tower opens with 39 more classrooms, and the stadium opens with it.',
    aside: true,
  },
  {
    stop: 'eaf',
    when: '2025–26 school year',
    title: 'EAF’s second year',
    text: 'Between Summits, the foundation kept going all year. Here is some of what it did.',
    boards: [
      { big: '224', small: 'AP Capstone students got research help and funding' },
      { big: 'Stanford', small: 'Student polling with the Stanford Democracy Lab' },
      { big: 'AI safety', small: 'A workshop series for students' },
      { big: 'Berkeley', small: 'UC Berkeley VenturePrep and InsightX talks' },
      { big: '125+', small: 'Thank-you gifts for teachers' },
    ],
  },
  {
    stop: 'day26',
    year: '’26',
    when: SUMMIT_26.when,
    title: SUMMIT_26.title,
    text: SUMMIT_26.text,
    summit: SUMMIT_26,
    photos: [
      photo(26, 'keynote', 'AI on smart eyewear', 'The keynote speaker on the gym floor, with a slide about AI on smart eyewear', [1400, 1399], { focus: '22% 60%' }),
      photo(26, 'headset', 'Headset on', 'The keynote speaker talks into a microphone while wearing a headset', [725, 725]),
      photo(26, 'soup', 'Free potato soup', 'A student beside a Culinary poster offering free potato soup', FULL, { focus: '85% 50%' }),
      photo(26, 'panel', 'The engineering panel', 'Seven panelists sit under a slide that reads Engineering Panel Discussion', [1400, 1054]),
      photo(26, 'flowers', 'Flowers for the speaker', 'A student hands the keynote speaker a bouquet in the gym', [1050, 1400], { focus: '60% 85%' }),
      photo(26, 'crew', 'With the adults who helped out', 'Nine adults in front of a green Emerald High backdrop in the gym', FULL),
      photo(26, 'snacks', 'Snack table', 'Five students stand behind a table of snacks', [1054, 1400], { focus: '55% 60%' }),
      photo(26, 'doorway', 'Between talks', 'Students and guests chat by the lecture hall doors', FULL, { focus: '45% 60%' }),
      photo(26, 'lecture-hall', 'Rows and rows', 'Rows of students face an engineering panel on stage', FULL),
      photo(26, 'panel-side', 'The panel, side on', 'Six panelists sit in a row, seen from the side', FULL, { focus: '40% 50%' }),
      photo(26, 'panel-talk', 'Answering questions', 'Four panelists on stage, one of them speaking', FULL),
      photo(26, 'talk', 'At the back of the room', 'Student hosts talk with the keynote speaker behind the audience', FULL, { focus: '85% 60%' }),
    ],
  },
  {
    stop: 'six26',
    when: 'Across campus',
    title: 'Six disciplines',
    text: 'Students taught, pitched, argued and showed what they had made, in every one of them.',
    photos: [
      photo(26, 'robotics', 'Robot demo', 'Students show a robot and purple balls to guests', FULL, { tag: 'TechVerse', focus: '68% 60%' }),
      photo(26, 'genes', 'What a gene does', 'Three students present to guests beside a screen about genes', FULL, { tag: 'BioSphere', focus: '82% 50%' }),
      photo(26, 'radon', 'All about radon', 'Two students present the element radon to a classroom', FULL, { tag: 'NovaSphere', focus: '10% 55%' }),
      photo(26, 'pitch', 'Asking for investment', 'A full classroom watches two students pitch beside a screen', FULL, { tag: 'VentureVerse', focus: '65% 60%' }),
      photo(26, 'art', 'Art on display', 'Guests look at student paintings and drawings set out on tables', FULL, { tag: 'ImagineX', focus: '50% 50%' }),
      photo(26, 'trial', 'Mock trial', 'Students act out a trial with a judge, a witness and two sides', [1400, 933], { tag: 'CivicVerse' }),
      photo(26, 'trash', 'Trash to Treasure, an app', 'Two students demonstrate an app called Trash to Treasure on a screen', FULL, { tag: 'TechVerse', focus: '60% 50%' }),
      photo(26, 'biology', 'Teaching a class', 'Two students present a biology slide to a classroom', FULL, { tag: 'BioSphere', focus: '18% 65%' }),
      photo(26, 'character', 'Designing a game character', 'Students present character designs to a classroom', FULL, { tag: 'ImagineX', focus: '65% 50%' }),
      photo(26, 'imagery', 'What imagery means', 'A student explains imagery in writing beside a screen', FULL, { tag: 'ImagineX', focus: '50% 50%' }),
      photo(26, 'judge', 'The judge', 'A student in a black robe behind a desk marked Judge, with a gavel', [1400, 933], { tag: 'CivicVerse' }),
      photo(26, 'civic-team', 'Case closed', 'Twelve students in front of a classroom whiteboard', [1400, 933], { tag: 'CivicVerse' }),
    ],
  },
  {
    stop: 'arts',
    when: 'Going up now',
    title: 'Room for more',
    text: 'The performing arts center will have a 600-seat theater. It is due in spring 2027.',
    aside: true,
  },
];

/** The chapters with photos, as stories that play on into each other. */
export const PHOTO_CHAPTERS = CHAPTERS.flatMap((c) => (c.photos ? [{ ...c, photos: c.photos }] : []));
export const STORIES: Story[] = PHOTO_CHAPTERS.map((c) => ({ label: c.title, slides: c.photos }));

/** One photo from public/gallery, all from Summit '25. */
const slide = (n: number, headline: string, alt: string, focus?: string): StorySlide => ({
  photo: { src: `/gallery/photo-${String(n).padStart(2, '0')}.jpg`, alt, width: 1200, height: n >= 27 ? 900 : 798 },
  headline,
  focus,
});

/** What a visitor can expect, on the last card. */
export const NEXT_STORY: Story = {
  label: 'What to expect',
  slides: [
    slide(4, 'Come with friends', 'Guests and students stand in the bleachers', '60% 50%'),
    slide(10, 'See student projects', 'Students gather around a robot they built', '40% 50%'),
    slide(12, 'Talk to experts', 'A student with a microphone talks with a visiting expert', '75% 50%'),
    {
      ...slide(27, SUMMIT_DATE_LABEL, 'The lecture hall, with empty seats near the front', '65% 50%'),
      cta: { label: 'Save your spot', to: '/home' },
    },
  ],
};
