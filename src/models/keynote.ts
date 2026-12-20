// This year's keynote speaker, shared by the keynote page (/keynote), the Lineup
// page's Keynote section and the portal's Summit '27 Keynote tab. Every fact here
// is from the Summit's own flyer (public/keynote/flyer.jpg).
export const KEYNOTE_PATH = '/keynote';

export const KEYNOTE = {
  name: 'Festus Ezeli',
  roles: ['NBA Champion', 'Philanthropist', 'Storyteller'],
  time: '8:30\u00a0AM',
  message: 'Every setback can be the beginning of a comeback.',
  short:
    'A 2015 NBA champion with the Golden State Warriors. When knee injuries ended his playing career, he started over, and built a life of purpose.',
  portrait: '/keynote/portrait.jpg',
  flyer: '/keynote/flyer.jpg',
};

/** His story in order, one stop per stretch of the bridge. */
export const KEYNOTE_STORY = [
  { mark: 'Age 16', title: 'A first basketball', text: 'Festus picked up a basketball for the first time at 16.' },
  { mark: 'Vanderbilt', title: 'Nigeria to the NBA', text: 'The game took him from Nigeria to Vanderbilt, and from Vanderbilt to the NBA.' },
  { mark: '2015', title: 'NBA champion', text: 'Nine years after that first basketball, he won a championship with the Golden State Warriors.' },
  { mark: 'The setback', title: 'When the game stopped', text: 'Knee injuries took him off the court and ended the career he’d worked for.' },
  { mark: 'The comeback', title: 'He started over', text: 'He built a life of purpose: schools, stories and a voice that helps others rise after a fall.' },
];

export const KEYNOTE_WORK = [
  { title: 'Two schools', text: 'He opened a K–12 school in Nigeria and a special needs school in Sacramento.' },
  { title: 'Rebuilding the Beast', text: 'He hosts a podcast about people who came back stronger.' },
  { title: 'NBC Sports and ESPN', text: 'He works as an analyst, and has given keynotes for Salesforce, Oracle and more.' },
  { title: 'Youth leadership', text: 'He mentors athletes and runs youth leadership camps in Africa.' },
];
