// The parts of the Summit day everyone shares (check-in, the keynote, lunch,
// closing), from the shared database's summit_day_blocks table (app repo,
// supabase/summit_day_blocks.sql). The app reads the same rows, so a time is
// changed there once, never here. No imports, so summitContent.ts can fill the
// list while summitDay.ts reads it.
export interface DayBlock {
  id: string;
  title: string;
  /** 24-hour "HH:mm". */
  start: string;
  end: string;
  /** Not an event (check-in, lunch): a neutral band, so it doesn't read as one. */
  isBreak: boolean;
  /** On everyone's day, with no way to take it off (the keynote). */
  required: boolean;
  /** The line under the title, or ''. */
  speaker: string;
  about: string;
}

/**
 * Filled by loadSummitContent, like MOCK_SESSIONS. These sample rows are only
 * for running without a database: with one, they are cleared before it answers.
 */
export const SUMMIT_DAY_BLOCKS: DayBlock[] = [
  { id: 'check-in', title: 'Check-in and Setup', start: '08:30', end: '09:30', isBreak: true, required: false, speaker: '', about: '' },
  {
    id: 'keynote', title: 'Welcome and keynote', start: '09:30', end: '10:15', isBreak: false, required: true,
    speaker: 'Speaker to be announced', about: 'The whole Summit together before the tracks begin. Everyone attends.',
  },
  { id: 'lunch', title: 'Lunch', start: '13:00', end: '13:45', isBreak: true, required: false, speaker: '', about: '' },
  { id: 'closing', title: 'Closing', start: '16:00', end: '16:30', isBreak: false, required: false, speaker: '', about: '' },
];

export interface DayBlockRow {
  id: string;
  title: string;
  start_time: string;
  end_time: string;
  is_break?: boolean | null;
  required?: boolean | null;
  speaker?: string | null;
  about?: string | null;
}

export function dayBlockFromRow(r: DayBlockRow): DayBlock {
  return {
    id: r.id,
    title: r.title,
    start: r.start_time,
    end: r.end_time,
    isBreak: r.is_break === true,
    required: r.required === true,
    speaker: r.speaker?.trim() ?? '',
    about: r.about?.trim() ?? '',
  };
}

export function replaceDayBlocks(next: DayBlock[]): void {
  SUMMIT_DAY_BLOCKS.splice(0, SUMMIT_DAY_BLOCKS.length, ...next);
}
