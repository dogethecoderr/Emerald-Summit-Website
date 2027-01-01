import { KEYNOTE } from '../models/keynote';
import { SUMMIT_DAY_BLOCKS } from '../models/dayBlocks';
import { summitHours } from '../models/summitDay';
import { FORMAT_NOTES } from '../models/tracks';
import { displayTime } from '../services/summitContent';

/**
 * The Summit day from the peak down: one terrace of the Summit figure
 * each. Every line is a fact the site or the app already states (the FAQ,
 * FORMAT_NOTES, the hours, the QR pass); what nobody has published yet is a
 * `pending` line, shown as a blank to fill rather than made up.
 */
export interface DayPart {
  name: string;
  points: string[];
  /** A fact not announced yet, shown as a visible blank. */
  pending?: string;
  photo?: { n: number; alt: string };
}

/** Built when it's shown, because the hours come from the database; a line about them waits until they load. */
export function dayParts(): DayPart[] {
  const hours = summitHours();
  const lunch = SUMMIT_DAY_BLOCKS.find((b) => b.id === 'lunch');
  return [
    {
      name: 'Check-in',
      points: [
        'Show your pass at the front desk',
        'Your pass is in the Emerald Summit app',
        ...(hours ? [`The day runs ${hours.label}`] : []),
      ],
      photo: { n: 1, alt: 'The lit EHS letters at the Emerald High entrance' },
    },
    {
      name: 'Opening keynote',
      points: [
        'The whole Summit together before the tracks begin',
        `This year’s speaker is ${KEYNOTE.name}, 2015 NBA champion`,
        'Last year’s keynote speaker was Dr. Bernard Kress',
      ],
      photo: { n: 8, alt: 'A speaker addresses the Summit from the gym floor' },
    },
    {
      name: 'Workshops',
      points: [
        FORMAT_NOTES.Workshop,
        'Come on your own or with a team',
        'No technical background needed',
      ],
      photo: { n: 10, alt: 'Students gather around a robot they built' },
    },
    {
      name: 'Presentations and exhibits',
      points: [
        FORMAT_NOTES.Presentation,
        FORMAT_NOTES.Exhibit,
        '30+ visiting experts give feedback',
      ],
      photo: { n: 19, alt: 'Two students show their project to a visiting expert' },
    },
    {
      name: 'Lunch',
      points: lunch ? [`${displayTime(lunch.start)} to ${displayTime(lunch.end)}`] : [],
      pending: 'Menu to be announced',
    },
    {
      name: 'Landing',
      points: [
        'Everyone back together in the gym',
        'Take home the feedback from your tracks',
        ...(hours ? [`The day wraps by ${hours.end}`] : []),
      ],
      photo: { n: 26, alt: 'Students and families fill the gym bleachers' },
    },
  ];
}
