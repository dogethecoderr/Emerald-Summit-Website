// This year's keynote speaker, for the keynote page and the speaker card. Every fact here
// is from the Summit's own flyer (public/keynote/flyer.jpg). He was 15 when he first
// touched a basketball: his TEDx talk says so, and it fits the dates (born October 1989,
// first team by summer 2005). His own website says 16.
export const KEYNOTE_PATH = '/keynote';
/** Where the page was until it went public on Dec 30, 2026; people were sent this address, so it still opens it. */
export const KEYNOTE_OLD_PATH = '/keynote-l3tcqcceuydy';

export const KEYNOTE = {
  name: 'Festus Ezeli',
  roles: ['NBA Champion', 'Philanthropist', 'Mentor'],
  message: 'Resilience. Perseverance. Reinvention.',
  short:
    'A 2015 NBA champion with the Golden State Warriors. When knee injuries ended his playing career, he started over, and built a life of purpose.',
  /** The line that leads into his name, wherever the silhouette is shown. */
  lead: 'Your Emerald Summit ’27 keynote speaker is',
  /** His black silhouette in green stage light, from the announcement video. */
  portrait: '/keynote/silhouette.jpg',
  portraitAlt: 'Black silhouette of Festus Ezeli in green stage light',
  /** The silhouette's head, for the landing hero's small circle. */
  face: '/keynote/silhouette-face.jpg',
  flyer: '/keynote/flyer.jpg',
};

/** His story in order, one stop per stretch of the bridge. */
export const KEYNOTE_STORY: { mark: string; title: string; text: string; photos?: { src: string; alt: string }[] }[] = [
  { mark: 'Age 15', title: 'A first basketball', text: 'Festus picked up a basketball for the first time at 15.' },
  { mark: 'Vanderbilt', title: 'Nigeria to the NBA', text: 'The game took him from Nigeria to Vanderbilt, and from Vanderbilt to the NBA.', photos: [{ src: '/keynote/dunk.jpg', alt: 'Festus Ezeli hanging from the rim after a dunk' }] },
  {
    mark: '2015',
    title: 'NBA champion',
    text: 'Ten years after that first basketball, he won a championship with the Golden State Warriors.',
    photos: [
      { src: '/keynote/champions.jpg', alt: 'The Warriors celebrating with the 2015 championship trophy' },
      { src: '/keynote/bench.jpg', alt: 'Festus Ezeli and Steph Curry laughing on the bench' },
    ],
  },
  { mark: 'Crucible moment', title: 'When the game stopped', text: 'Knee injuries took him off the court and ended the career he’d worked for.' },
  { mark: 'The turnaround', title: 'He started over', text: 'He built a life of purpose: schools, stories and a voice that helps others rise after a fall.', photos: [{ src: '/keynote/speaking.jpg', alt: 'Festus Ezeli smiling on stage with a microphone' }] },
];

export const KEYNOTE_WORK = [
  { title: 'Two schools', text: 'He opened a K–12 school in Nigeria and a special needs school in Sacramento.' },
  { title: 'Rebuilding the Beast', text: 'He hosts a podcast about people who came back stronger.' },
  { title: 'NBC Sports and ESPN', text: 'He works as an analyst, and has given keynotes for Salesforce, Oracle and more.' },
  { title: 'Youth leadership', text: 'He mentors athletes and runs youth leadership camps in Africa.' },
];
