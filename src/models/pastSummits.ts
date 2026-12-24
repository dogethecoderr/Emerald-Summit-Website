// The past Summits page (src/pages/PastSummitsPage.tsx): each Summit between the
// building phases of the school it happened in. Sources, checked Dec 22, 2026:
// the Summits' dates, numbers and keynotes are EAF's own pages and Vision
// document (Summit '26 sign-ups and schools: the organizers, same day, replacing
// the published 225+ and 6); the campus dates are Dublin Unified's, as reported by Patch,
// Pleasanton Weekly and IMEG (the school's structural engineer).
import type { CampusStop } from '../landing/campusScene';
import type { Story, StorySlide } from '../landing/StoryViewer';
import { SUMMIT_DATE_LABEL } from './summitFacts';

/** Not linked from anywhere yet: a test page to look at before it joins the site. */
export const PAST_SUMMITS_PATH = '/past-summits';

export interface CampusStory {
  stop: CampusStop;
  when: string;
  title: string;
  text: string;
  /** A Summit rather than a building phase: its card is bigger and has figures. */
  summit?: { keynote: string; facts: [string, string][]; stories: Story[] };
}

const TALL: Record<number, [number, number]> = { 3: [900, 1200], 9: [960, 1200], 16: [960, 1200], 34: [900, 1200], 35: [900, 1200] };

/** One photo from public/gallery with its words; `alt` says what is in the picture. */
const slide = (n: number, headline: string, alt: string, focus?: string): StorySlide => {
  // The phone photos (27 on, and 6) are 4:3, the photographer's 3:2.
  const [width, height] = TALL[n] ?? [1200, n >= 27 || n === 6 ? 900 : 798];
  return { photo: { src: `/gallery/photo-${String(n).padStart(2, '0')}.jpg`, alt, width, height }, headline, focus };
};

/** Every photo is from Summit '25. Photo 29 is left out: it is mostly students' full names. */
const SUMMIT_25_STORIES: Story[] = [
  {
    label: 'Opening',
    slides: [
      slide(3, 'Photo wall', 'Three guests in front of a green Emerald High backdrop', '50% 45%'),
      slide(1, 'Front entrance', 'The lit EHS letters at the Emerald High entrance'),
      slide(26, '325 people in the gym', 'Students and families fill the gym bleachers', '70% 50%'),
      slide(23, 'Student hosts', 'A student host speaks into a microphone on the gym floor'),
      slide(8, 'Guest speakers', 'A speaker with a microphone gestures to the crowd', '42% 50%'),
      slide(36, 'Organizers and guests', 'Organizers and guests lined up in the school lobby'),
    ],
  },
  {
    label: 'Projects',
    slides: [
      slide(10, 'Robotics', 'Students gather around a robot they built', '40% 50%'),
      slide(7, 'Questions from visitors', 'Robotics team members talk with a visitor', '45% 50%'),
      slide(13, 'Chair design', 'A student walks a visitor through a design project poster', '55% 50%'),
      slide(19, 'Talking to an expert', 'Two students show their project to a visiting expert'),
      slide(18, 'Team projects', 'Three students present together to a visiting expert', '92% 50%'),
    ],
  },
  {
    label: 'VentureVerse',
    slides: [
      slide(28, 'Business panel', 'A VentureVerse panel on stage in the lecture hall'),
      slide(30, 'BiteWise pitch', 'A team presents their BiteWise nutrition idea', '45% 50%'),
      slide(33, 'Stock Market Challenge', 'The Stock Market Challenge final ranking on a screen', '62% 50%'),
      slide(35, 'Certificates', 'Two students hold up their certificates outside', '50% 30%'),
    ],
  },
];

/** One of the organizers' Summit '26 photos, from public/past-summits/26: 1400 wide and 4:3 unless `size` says otherwise. */
const slide26 = (name: string, headline: string, alt: string, focus?: string, [width, height] = [1400, 1050]): StorySlide => ({
  photo: { src: `/past-summits/26/${name}.jpg`, alt, width, height },
  headline,
  focus,
});

/** Left out on purpose: photos where a student's name can be read. */
const SUMMIT_26_STORIES: Story[] = [
  {
    label: 'Speakers',
    slides: [
      slide26('keynote', 'Dr. Bernard Kress', 'The keynote speaker on the gym floor, with a slide about AI on smart eyewear', '22% 60%', [1400, 1398]),
      slide26('headset', 'Trying on a headset', 'The keynote speaker wearing a headset in front of the words Keep it simple', '40% 58%', [1050, 1400]),
      slide26('panel', 'Engineering panel', 'Seven panelists sit under a slide that reads Engineering Panel Discussion', '45% 50%', [1400, 1054]),
      slide26('speaker', 'CivicVerse guest', 'A guest speaker gestures in front of a whiteboard', '57% 50%', [1400, 933]),
    ],
  },
  {
    label: 'Tracks',
    slides: [
      slide26('genes', 'How DNA works', 'Three students present to guests beside a screen', '82% 50%'),
      slide26('robotics', 'Robot demo', 'Students show a robot and purple balls to guests', '68% 60%'),
      slide26('biology', 'Biology lesson', 'Two students present a biology slide to a classroom', '18% 65%'),
      slide26('mock-trial', 'Mock trial', 'A guest speaker holds an Emerald Summit ’26 notebook beside a desk marked Bailiff', '28% 50%', [1400, 933]),
      slide26('pitch', 'Business pitches', 'A full classroom watches two students pitch beside a screen', '65% 60%'),
      slide26('design', 'Product design', 'Students at tables in a product design session', '50% 50%'),
    ],
  },
  {
    label: 'People',
    slides: [
      slide26('civic-team', 'The CivicVerse room', 'Twelve students in front of a classroom whiteboard', '50% 50%', [1000, 666]),
      slide26('soup', 'Free potato soup', 'A student beside a Culinary poster offering free potato soup', '85% 50%'),
      slide26('snacks', 'Snack table', 'Five students stand behind a table of snacks', '55% 60%', [1054, 1400]),
      slide26('crew', 'Adults who helped out', 'Nine adults in front of a green Emerald High backdrop in the gym', '50% 50%'),
    ],
  },
];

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

export const CAMPUS_STORY: CampusStory[] = [
  {
    stop: 'opens',
    when: 'August 2024',
    title: 'Emerald High opens',
    text: 'Alameda County’s first new high school in 50 years. It started with one academic tower, a 2,400-seat gym and a 137-seat lecture hall.',
  },
  {
    stop: 'summit25',
    when: 'April 19, 2025',
    title: 'Emerald Summit ’25',
    text: 'The first Summit, planned and run by students in the school’s first year.',
    summit: {
      keynote: 'Sabeer Bhatia, co-founder of Hotmail',
      facts: [
        ['325', 'participants'],
        ['6', 'high schools'],
        ['35+', 'experts'],
        ['20', 'tracks'],
      ],
      stories: SUMMIT_25_STORIES,
    },
  },
  {
    stop: 'tower',
    when: 'July 24, 2025',
    title: 'Second tower and stadium',
    text: 'The second three-story tower added 39 classrooms. The stadium opened with it.',
  },
  {
    stop: 'summit26',
    when: 'March 7, 2026',
    title: 'Emerald Summit ’26',
    text: 'The second Summit, and the first with six disciplines.',
    summit: {
      keynote: 'Dr. Bernard Kress, XR engineering executive at Google',
      facts: [
        ['350+', 'sign-ups'],
        ['8', 'schools'],
        ['30+', 'experts'],
        ['20+', 'tracks'],
      ],
      stories: SUMMIT_26_STORIES,
    },
  },
  {
    stop: 'arts',
    when: 'Spring 2027',
    title: 'Performing arts center',
    text: 'A 600-seat theater, under construction now.',
  },
];
