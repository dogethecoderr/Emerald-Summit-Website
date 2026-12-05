// "Did you know?" facts for the loading screen (src/components/FunFactLoader.tsx).
// Every fact comes from the site's own copy (src/models/summitFacts.ts, the
// landing page, the Donate section, About the app), so a fact here never says
// something the rest of the site does not. Keep them short: one or two lines
// on a phone. Wording rules apply: "Summit" capitalized, "disciplines", "track".
export const LOADING_FACTS: readonly string[] = [
  "Emerald Summit '27 is on Saturday, January 23, 2027, at Emerald High School in Dublin, CA.",
  'The Summit is 100% free to attend.',
  'The Summit is the Tri-Valley’s largest student-led conference.',
  'Six disciplines, one day: TechVerse, VentureVerse, BioSphere, NovaSphere, CivicVerse and ImagineX.',
  'The Summit is STEAM+: science, technology, engineering, arts and math, plus business and law.',
  'There are 20+ tracks at the Summit, and 30+ visiting experts.',
  'The Summit values collaboration over competition. There are no judges or winners, just ideas, teamwork and feedback.',
  'Students bring work in progress to the Summit and leave with a clearer path forward for their ideas.',
  'CivicVerse brings law and civics to the Summit, including Mock Trial.',
  'VentureVerse has an Entrepreneurship Shark Tank track.',
  'The Summit is an initiative of the EHS Academic Foundation (EAF), a 501(c)(3) that backs student-initiated projects.',
  'The Summit’s app was 100% built by Emerald High School students.',
  'The Summit’s logo is an emerald dragon inside a ring of the six disciplines.',
  'The Summit runs from 9 AM to 5 PM, all on one campus: Emerald High.',
];

/** A random starting fact, so a reload does not always open on the same one. */
export function firstFactIndex(random: () => number = Math.random): number {
  return Math.floor(random() * LOADING_FACTS.length) % LOADING_FACTS.length;
}
