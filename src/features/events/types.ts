export type EntryKind = 'event' | 'birthday' | 'reminder' | 'important';
export type CalRepeat = 'none' | 'weekly' | 'monthly' | 'yearly';
/** 'day' = on the day (at its time, or 9:00 for all-day). */
export type Remind = 'none' | 'day' | '1d' | '1w';

export interface CalEntry {
  id: string;
  title: string;
  kind: EntryKind;
  /** "YYYY-MM-DD" — first occurrence (for birthdays: the birth date). */
  date: string;
  /** "HH:MM"; absent = all day. */
  time?: string;
  repeat: CalRepeat;
  remind: Remind;
  notes: string;
  /** Birthdays: birth year unknown, so don't show an age. */
  noYear?: boolean;
  /** Repeat every N units (weeks/months/years); absent = 1. */
  interval?: number;
  /** "YYYY-MM-DD" — last day a repeating entry may occur. */
  until?: string;
  /** "YYYY-MM-DD" occurrences that were skipped. */
  exceptions?: string[];
  /** "HH:MM"; end time for timed entries. */
  endTime?: string;
  location?: string;
}

export const REMINDS: { id: Remind; label: string }[] = [
  { id: 'none', label: 'No reminder' },
  { id: 'day', label: 'On the day' },
  { id: '1d', label: '1 day before' },
  { id: '1w', label: '1 week before' },
];

export const CAL_REPEATS: { id: CalRepeat; label: string }[] = [
  { id: 'none', label: 'Once' },
  { id: 'weekly', label: 'Weekly' },
  { id: 'monthly', label: 'Monthly' },
  { id: 'yearly', label: 'Yearly' },
];
