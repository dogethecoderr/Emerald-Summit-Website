// The past Summits page (src/pages/PastSummitsPage.tsx): each Summit between the
// building phases of the school it happened in. Sources, checked Dec 22, 2026:
// the Summits' dates, numbers and keynotes are EAF's own pages and Vision
// document; the campus dates are Dublin Unified's, as reported by Patch,
// Pleasanton Weekly and IMEG (the school's structural engineer).
import type { CampusStop } from '../landing/campusScene';
import type { RailPhoto } from '../landing/PhotoRail';

/** Not linked from anywhere yet: a test page to look at before it joins the site. */
export const PAST_SUMMITS_PATH = '/past-summits';

export interface PhotoGroup {
  label: string;
  photos: RailPhoto[];
}

export interface CampusStory {
  stop: CampusStop;
  when: string;
  title: string;
  text: string;
  /** A Summit rather than a building phase: its card is bigger and has figures. */
  summit?: { keynote: string; facts: [string, string][]; highlights?: PhotoGroup[]; pending?: string };
}

const shot = (n: number, alt: string, height = 798): RailPhoto => ({ src: `/gallery/photo-${String(n).padStart(2, '0')}.jpg`, alt, width: 1200, height });

export const CAMPUS_STORY: CampusStory[] = [
  {
    stop: 'opens',
    when: 'August 2024',
    title: 'Emerald High opens',
    text: 'Alameda County’s first new high school in 50 years starts with one academic tower, a 2,400-seat gym and a 137-seat lecture hall.',
  },
  {
    stop: 'summit25',
    when: 'April 19, 2025',
    title: 'Emerald Summit ’25',
    text: 'The school’s first STEAM Summit, planned and run by students before their first year here was over.',
    summit: {
      keynote: 'Sabeer Bhatia, co-founder of Hotmail',
      facts: [
        ['325', 'participants'],
        ['6', 'high schools'],
        ['35+', 'experts'],
        ['20', 'tracks'],
      ],
      highlights: [
        {
          label: 'In the gym',
          photos: [
            shot(26, 'Students and families fill the gym bleachers'),
            shot(11, 'The crowd on its feet in the bleachers'),
            shot(15, 'Families and guests watch from the front rows'),
            shot(4, 'Guests stand among the students in the stands'),
          ],
        },
        {
          label: 'Projects',
          photos: [
            shot(10, 'Students gather around a robot they built'),
            shot(13, 'A student walks a visitor through her design project poster'),
            shot(7, 'Robotics team members talk with a visitor'),
          ],
        },
        {
          label: 'On the floor',
          photos: [
            shot(19, 'Two students show their project to a visiting expert'),
            shot(17, 'Three students present to a visiting expert'),
            shot(20, 'A student speaks with a visiting expert on the gym floor'),
          ],
        },
        {
          label: 'VentureVerse',
          photos: [
            shot(28, 'A VentureVerse panel on stage in the lecture hall', 900),
            shot(30, 'A team presents their BiteWise nutrition idea', 900),
            shot(31, 'Two students present the problem their idea solves', 900),
            shot(27, 'The lecture hall from the back row', 900),
          ],
        },
        {
          label: 'Welcome',
          photos: [shot(1, 'The lit EHS letters at the Emerald High entrance'), shot(36, 'Organizers and guests in the school lobby', 900)],
        },
      ],
    },
  },
  {
    stop: 'tower',
    when: 'July 24, 2025',
    title: 'The campus doubles',
    text: 'A second three-story tower opens with 39 more classrooms, along with the stadium and its ticket booth.',
  },
  {
    stop: 'summit26',
    when: 'March 7, 2026',
    title: 'Emerald Summit ’26',
    text: 'The second Summit had more school to fill, and grew to six disciplines.',
    summit: {
      keynote: 'Dr. Bernard Kress, XR engineering executive at Google',
      facts: [
        ['225+', 'sign-ups'],
        ['6', 'Tri-Valley schools'],
        ['30+', 'experts'],
        ['20+', 'tracks'],
      ],
      pending: 'Photos from Summit ’26 are on the way.',
    },
  },
  {
    stop: 'arts',
    when: 'Spring 2027',
    title: 'Still building',
    text: 'The 600-seat performing arts center is going up now. It’s due a few months after the next Summit.',
  },
];
