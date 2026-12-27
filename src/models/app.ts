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

/** The app's hype video, with sound (portrait, 9:16). */
export const APP_FILM = { src: media('film.mp4'), poster: media('film.jpg'), seconds: 60 };

/** What opens when you tap a discipline in the app, beside a photo of the real thing at a past Summit. */
export const APP_WORLDS = [
  { id: 'techverse', name: 'TechVerse', about: 'Robots, code and an AI Playground', photo: '/gallery/photo-10.jpg', alt: 'Students gather around a robot they built' },
  { id: 'ventureverse', name: 'VentureVerse', about: 'Pitch your business to a Shark Tank', photo: '/gallery/photo-28.jpg', alt: 'A VentureVerse panel at Summit ’25' },
  { id: 'biosphere', name: 'BioSphere', about: 'Psychology, genetics and health', photo: '/past-summits/26/biology.jpg', alt: 'Two students present a biology slide to a classroom' },
  { id: 'novasphere', name: 'NovaSphere', about: 'Core sciences and the climate', photo: '/past-summits/26/lecture-hall.jpg', alt: 'Students and guests in the lecture hall at Summit ’26' },
  { id: 'civicverse', name: 'CivicVerse', about: 'Argue a case in Mock Trial', photo: '/past-summits/26/mock-trial.jpg', alt: 'A guest and a student at the Mock Trial' },
  { id: 'imaginex', name: 'ImagineX', about: 'Art, writing, music and improv', photo: '/past-summits/26/art.jpg', alt: 'Guests look at student artwork set out on tables' },
] as const;

/** What the app does for each person who comes, by role. */
export const APP_FOR = [
  { who: 'Participants', what: 'Pick your tracks, join your team with a code and answer your track’s questions before the day.' },
  { who: 'Parents and spectators', what: 'Save a spot to watch, and know which room to be in.' },
  { who: 'Experts', what: 'Choose the tracks you’ll visit and introduce yourself to students.' },
  { who: 'Volunteers', what: 'See where you’re needed, scan passes at the front desk and log your hours.' },
] as const;
