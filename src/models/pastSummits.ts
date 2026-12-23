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
  summit?: { keynote: string; facts: [string, string][]; stories?: Story[]; better?: string[] };
}

const TALL: Record<number, [number, number]> = { 3: [900, 1200], 9: [960, 1200], 16: [960, 1200], 34: [900, 1200], 35: [900, 1200] };

/** One photo from public/gallery with its words; `alt` says what is in the picture. */
const slide = (n: number, headline: string, caption: string, alt: string, focus?: string): StorySlide => {
  // The phone photos (27 on, and 6) are 4:3, the photographer's 3:2.
  const [width, height] = TALL[n] ?? [1200, n >= 27 || n === 6 ? 900 : 798];
  return { photo: { src: `/gallery/photo-${String(n).padStart(2, '0')}.jpg`, alt, width, height }, headline, caption, focus };
};

/** Every photo is from Summit '25. Photo 29 is left out: it is mostly students' full names. */
const SUMMIT_25_STORIES: Story[] = [
  {
    label: 'Doors open',
    slides: [
      slide(1, 'The lights are on', 'Balloons, big letters and a poster of the keynote speaker at the front doors.', 'The lit EHS letters at the Emerald High entrance'),
      slide(3, 'Picture day', 'Guests stop at the Emerald wall on their way in.', 'Three guests in front of a green Emerald High backdrop', '50% 45%'),
      slide(36, 'The whole crew', 'Organizers and guests, together in the school lobby.', 'Organizers and guests lined up in the school lobby'),
    ],
  },
  {
    label: 'Full house',
    slides: [
      slide(26, 'The gym fills up', '325 people came to the first Summit.', 'Students and families fill the gym bleachers', '70% 50%'),
      slide(15, 'Front row', 'Families and guests sat right alongside the students.', 'Families and guests watch from the front rows'),
      slide(22, 'Worth filming', 'Somebody always has a phone out for the good part.', 'A guest films from the bleachers', '30% 50%'),
      slide(11, 'Everybody up', 'The whole room, out of their seats.', 'The crowd on its feet in the bleachers', '60% 50%'),
    ],
  },
  {
    label: 'On the mic',
    slides: [
      slide(23, 'Students run the show', 'Students planned the day, and hosted it too.', 'A student host speaks into a microphone on the gym floor'),
      slide(8, 'Hear from the pros', 'More than 35 experts came to share what they know.', 'A speaker with a microphone gestures to the crowd', '42% 50%'),
      slide(5, 'Look up there', 'A shout-out to somebody in the stands.', 'A speaker points up to the stands beside a student host', '70% 50%'),
      slide(21, 'Flowers and a thank you', 'Student hosts thank a guest at center court.', 'Two student hosts smile beside a guest holding flowers', '95% 50%'),
    ],
  },
  {
    label: 'Projects',
    slides: [
      slide(10, 'They built that', 'A robot, and the students who can tell you how every part works.', 'Students gather around a robot they built', '40% 50%'),
      slide(7, 'Ask them anything', 'Robotics students take questions up close.', 'Robotics team members talk with a visitor', '45% 50%'),
      slide(13, 'From sketch to chair', 'One student’s design project, from first model to finished build.', 'A student walks a visitor through a design project poster', '55% 50%'),
      slide(9, 'Show and explain', 'The best part of a project is telling somebody about it.', 'A student explains a robotics project', '50% 25%'),
    ],
  },
  {
    label: 'Face to face',
    slides: [
      slide(19, 'Your idea, their ear', 'Two students, one microphone and an expert who is listening.', 'Two students show their project to a visiting expert'),
      slide(17, 'Make your case', 'Students explain their thinking in front of the whole gym.', 'Two students present to a visiting expert', '55% 50%'),
      slide(20, 'One on one', 'Real questions, and real feedback.', 'A student speaks with a visiting expert on the gym floor', '65% 50%'),
      slide(18, 'Bring your friends', 'Ideas are easier to share as a team.', 'Three students present together to a visiting expert', '92% 50%'),
    ],
  },
  {
    label: 'VentureVerse',
    slides: [
      slide(28, 'The panel sits down', 'A VentureVerse panel in the school’s lecture hall.', 'A VentureVerse panel on stage in the lecture hall'),
      slide(30, 'Pitch it', 'BiteWise: smart nutrition for a healthier you.', 'A team presents their BiteWise nutrition idea', '45% 50%'),
      slide(31, 'Start with a problem', 'Every good pitch does.', 'Two students present the problem their idea solves', '95% 50%'),
      slide(33, 'A $2 million finish', 'The final ranking in the Stock Market Challenge, all in pretend money.', 'The Stock Market Challenge final ranking on a screen', '62% 50%'),
      slide(35, 'Taking it home', 'Certificates in hand, and a story to tell.', 'Two students hold up their certificates outside', '50% 30%'),
      slide(34, 'Next time, it’s you', 'These were somebody’s first Summit memories. Yours can start in January.', 'Two students smile with their certificates outside', '50% 20%'),
    ],
  },
];

/** One of the organizers' Summit '26 photos, from public/past-summits/26: 1400 wide and 4:3 unless `size` says otherwise. */
const slide26 = (name: string, headline: string, caption: string, alt: string, focus?: string, [width, height] = [1400, 1050]): StorySlide => ({
  photo: { src: `/past-summits/26/${name}.jpg`, alt, width, height },
  headline,
  caption,
  focus,
});

/** Left out on purpose: photos where a student's name can be read. */
const SUMMIT_26_STORIES: Story[] = [
  {
    label: 'Keynote',
    slides: [
      slide26('keynote', 'Glasses that think', 'Dr. Bernard Kress shows where AI and smart eyewear are heading.', 'The keynote speaker on the gym floor, with a slide about AI on smart eyewear', '22% 60%', [1400, 1398]),
      slide26('headset', 'Keep it simple', 'He didn’t just talk about headsets. He put one on.', 'The keynote speaker wearing a headset in front of the words Keep it simple', '40% 58%', [1050, 1400]),
    ],
  },
  {
    label: 'Engineering',
    slides: [
      slide26('panel', 'Seven seats, one stage', 'The Engineering Panel Discussion, up close.', 'Seven panelists sit under a slide that reads Engineering Panel Discussion', '45% 50%', [1400, 1054]),
      slide26('lecture-hall', 'Pull up a seat', 'Snacks, water and a good view of the panel.', 'Students watch the engineering panel from the back of the lecture hall', '20% 50%', [1400, 1054]),
      slide26('robotics', 'Watch it go', 'Students put their robot to work, right there on the floor.', 'Students show a robot and purple balls to guests', '68% 60%'),
    ],
  },
  {
    label: 'Science',
    slides: [
      slide26('genes', 'It’s in the genes', 'Students take guests through how DNA works.', 'Three students present to guests beside a screen', '82% 50%'),
      slide26('biology', 'Teach the room', 'A biology lesson, taught by students.', 'Two students present a biology slide to a classroom', '18% 65%'),
      slide26('explain', 'Ask the expert', 'Sometimes the expert is the student.', 'A student explains an idea to two guests', '52% 50%'),
    ],
  },
  {
    label: 'Civics',
    slides: [
      slide26('speaker', 'Speak up', 'A guest makes the point with both hands.', 'A guest speaker gestures in front of a whiteboard', '57% 50%', [1400, 933]),
      slide26('mock-trial', 'All rise', 'The bailiff’s desk is set, and a guest has the floor.', 'A guest speaker holds an Emerald Summit ’26 notebook beside a desk marked Bailiff', '28% 50%', [1400, 933]),
      slide26('civic-team', 'Case closed', 'The CivicVerse room, all together.', 'Twelve students in front of a classroom whiteboard', '50% 50%', [1000, 666]),
    ],
  },
  {
    label: 'Big ideas',
    slides: [
      slide26('pitch', 'Make the ask', 'A student team pitches to a packed room.', 'A full classroom watches two students pitch beside a screen', '65% 60%'),
      slide26('design', 'Start with a prompt', 'Students work through a design challenge, table by table.', 'Students at tables in a product design session', '50% 50%'),
      slide26('art', 'Take a closer look', 'Student art and writing, worth slowing down for.', 'Two guests study student work laid out on tables', '68% 50%'),
    ],
  },
  {
    label: 'Together',
    slides: [
      slide26('soup', 'Soup’s on', 'Free potato soup, from the culinary students.', 'A student beside a Culinary poster offering free potato soup', '85% 50%'),
      slide26('snacks', 'Fuel up', 'Chips, cookies and five friendly faces.', 'Five students stand behind a table of snacks', '55% 60%', [1054, 1400]),
      slide26('crew', 'Until next time', 'Some of the grown-ups who helped make the day happen.', 'Nine adults in front of a green Emerald High backdrop in the gym', '50% 50%'),
    ],
  },
];

/** The visitor's own story, on the last card. */
export const YOUR_STORY: Story = {
  label: 'You',
  slides: [
    slide(4, 'You walk in', `${SUMMIT_DATE_LABEL}. The stands are filling up, and you know a few faces already.`, 'Guests and students stand in the bleachers', '60% 50%'),
    slide(10, 'You find your people', 'Robots, art, business, science, civics. Somebody here is into the same thing you are.', 'Students gather around a robot they built', '40% 50%'),
    slide(12, 'You get the mic', 'An expert asks about your idea, and wants to hear the answer.', 'A student with a microphone talks with a visiting expert', '75% 50%'),
    {
      ...slide(27, 'This seat is open', 'All that’s missing from this picture is you.', 'The lecture hall, with empty seats near the front', '65% 50%'),
      cta: { label: 'Save your spot', to: '/home' },
    },
  ],
};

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
      stories: SUMMIT_25_STORIES,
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
    text: 'The second Summit had a bigger campus to fill, and more to choose from.',
    summit: {
      keynote: 'Dr. Bernard Kress, XR engineering executive at Google',
      facts: [
        ['350+', 'sign-ups'],
        ['8', 'schools'],
        ['30+', 'experts'],
        ['20+', 'tracks'],
      ],
      better: ['Grew to six disciplines', 'Two more schools than the first year'],
      stories: SUMMIT_26_STORIES,
    },
  },
  {
    stop: 'arts',
    when: 'Spring 2027',
    title: 'Still building',
    text: 'The 600-seat performing arts center is going up now. It’s due a few months after the next Summit.',
  },
];
