// The app's page (/app, src/pages/AppPage.tsx): its address, the recordings
// it plays and the video. Everything is in public/app-media/. The recordings
// are the real app with a made-up attendee; how to remake them is in the
// README ("The app page").
export const APP_PATH = '/app';

const media = (file: string) => `/app-media/${file}`;
export const clipSrc = (name: string) => media(`${name}.mp4`);
export const clipPoster = (name: string) => media(`${name}.jpg`);
/** A discipline's own page, for people with reduced motion on: its recording waits for the play button. */
export const clipStill = (name: string) => media(`${name}-still.jpg`);

/** A discipline's own video (portrait, 9:16), shown when someone picks that discipline. */
export const filmSrc = (id: string) => media(`${id}-film.mp4`);
export const filmPoster = (id: string) => media(`${id}-film.jpg`);

/** The app's hype video, with sound (portrait, 9:16). */
export const APP_FILM = { src: media('film.mp4'), poster: media('film.jpg'), seconds: 60 };

export interface AppPhoto { src: string; alt: string }

/** The photos beside a picked discipline's video, name tags blurred: <id>-photo-1.jpg and on. Each list is what shows together, one tall photo or two wide ones. */
const photos = (id: string, ...pages: string[][]): AppPhoto[][] => {
  let n = 0;
  return pages.map((page) => page.map((alt) => ({ src: media(`${id}-photo-${++n}.jpg`), alt })));
};

/** What opens when you tap a discipline in the app, beside a photo of the real thing at a past Summit. */
export const APP_WORLDS = [
  {
    id: 'techverse', name: 'TechVerse', about: 'Robots, code and an AI Playground', photo: media('techverse-about.jpg'), alt: 'Students gather around a robot they built',
    photos: photos(
      'techverse',
      ['Guests watch a robot drive on a mat', 'A student explains a robot to a guest'],
      ['A student points at a hand-tracking demo on a big screen'],
      ['Two students present an app called Trash to Treasure', 'A student shows a chair design on a poster'],
      ['A robotics student talks through how a part works'],
      ['The engineering panel at Summit ’26', 'Panelists listen to a question'],
    ),
  },
  {
    id: 'ventureverse', name: 'VentureVerse', about: 'Pitch your business to a Shark Tank', photo: '/gallery/photo-28.jpg', alt: 'A VentureVerse panel at Summit ’25',
    photos: photos(
      'ventureverse',
      ['The VentureVerse panel at Summit ’25', 'A full room watches a presentation'],
      ['A student talks through slides beside a screen'],
      ['A student presents slides from a laptop'],
    ),
  },
  {
    id: 'biosphere', name: 'BioSphere', about: 'Psychology, genetics and health', photo: '/past-summits/26/biology.jpg', alt: 'Two students present a biology slide to a classroom',
    photos: photos(
      'biosphere',
      ['A team explains genes to guests', 'A team presents a nutrition app called BiteWise'],
      ['Students present on the big screen in the gym'],
      ['Two students present slides to a classroom', 'Two students present an idea for treating wounds'],
    ),
  },
  {
    id: 'novasphere', name: 'NovaSphere', about: 'Core sciences and the climate', photo: '/past-summits/26/lecture-hall.jpg', alt: 'Students and guests in the lecture hall at Summit ’26',
    photos: photos(
      'novasphere',
      ['Two students give a science presentation', 'The lecture hall during a panel'],
      ['Dr. Bernard Kress, the ’26 keynote, wearing a headset in the gym'],
      ['The front of Emerald High School', 'The Emerald High School campus at dusk'],
    ),
  },
  {
    id: 'civicverse', name: 'CivicVerse', about: 'Argue a case in Mock Trial', photo: '/past-summits/26/mock-trial.jpg', alt: 'A guest and a student at the Mock Trial',
    photos: photos(
      'civicverse',
      ['The judge at the Mock Trial'],
      ['The jury talks it over', 'A student hands a paper to the judge'],
      ['A student argues before the judge', 'A student and a guest at the Mock Trial'],
      ['A student argues a case'],
      ['A guest speaks to the room', 'Everyone from the Mock Trial'],
    ),
  },
  {
    id: 'imaginex', name: 'ImagineX', about: 'Art, writing, music and improv', photo: '/past-summits/26/art.jpg', alt: 'Guests look at student artwork set out on tables',
    photos: photos(
      'imaginex',
      ['Guests look at student artwork', 'A student leads a session on imagery'],
      ['Two guests with a book, The Isle of Whispers'],
      ['A student shows a picture on a big screen', 'Students present character designs'],
      ['Students present a game', 'Guests around the tables at an ImagineX session'],
    ),
  },
] as const;
export type AppWorld = (typeof APP_WORLDS)[number];

/** What the app does for each person who comes, by role. */
export const APP_FOR = [
  { who: 'Participants', what: 'Pick your tracks, join your team with a code and answer your track’s questions before the day.' },
  { who: 'Parents and spectators', what: 'Save a spot to watch, and know which room to be in.' },
  { who: 'Experts', what: 'Choose the tracks you’ll visit and introduce yourself to students.' },
  { who: 'Volunteers', what: 'See where you’re needed, scan passes at the front desk and log your hours.' },
] as const;
