import { registerPersisted } from '@/services/persist';
import { useSyncExternalStore } from 'react';
import { Bell, CalendarDays, Cake, Star } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { CalEntry, CalRepeat, EntryKind, Remind } from './types';

/* ---------- dates (local time, day precision) ---------- */

export const today = () => {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
};
export const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
export const addMonths = (d: Date, n: number) => {
  const first = new Date(d.getFullYear(), d.getMonth() + n, 1);
  const last = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  return new Date(first.getFullYear(), first.getMonth(), Math.min(d.getDate(), last));
};
export const diffDays = (a: Date, b: Date) => Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 86_400_000);
export const sameDay = (a: Date, b: Date) => diffDays(a, b) === 0;
export const startOfMonth = (d: Date) => new Date(d.getFullYear(), d.getMonth(), 1);
/** Monday = 0 … Sunday = 6 */
export const weekdayMon = (d: Date) => (d.getDay() + 6) % 7;
export const WEEKDAYS_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export const toISODate = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const fromISODate = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};

export const formatDate = (d: Date, opts: { weekday?: boolean; year?: boolean } = {}) =>
  d.toLocaleDateString(undefined, { weekday: opts.weekday ? 'short' : undefined, day: 'numeric', month: 'short', year: opts.year ? 'numeric' : undefined });
export const formatMonth = (d: Date) => d.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
export const formatTime = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
};
export function relativeDay(d: Date) {
  const n = diffDays(today(), d);
  return n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : n === -1 ? 'Yesterday' : d.toLocaleDateString(undefined, { weekday: 'long' });
}

/* ---------- kinds ---------- */

export const KINDS: Record<EntryKind, { label: string; plural: string; short: string; icon: LucideIcon; bg: string; fg: string; repeat: CalRepeat; remind: Remind; placeholder: string }> = {
  event: { label: 'Event', plural: 'Events', short: 'Event', icon: CalendarDays, bg: 'color-mix(in srgb, var(--color-mod-events) 15%, transparent)', fg: 'var(--color-mod-events)', repeat: 'none', remind: 'day', placeholder: 'e.g. Dinner with Arjun' },
  birthday: { label: 'Birthday', plural: 'Birthdays', short: 'Birthday', icon: Cake, bg: 'color-mix(in srgb, var(--color-mod-notes) 15%, transparent)', fg: 'var(--color-mod-notes)', repeat: 'yearly', remind: '1d', placeholder: 'Whose birthday? e.g. Priya' },
  reminder: { label: 'Reminder', plural: 'Reminders', short: 'Reminder', icon: Bell, bg: 'color-mix(in srgb, var(--color-mod-ideas) 15%, transparent)', fg: 'var(--color-mod-ideas)', repeat: 'none', remind: 'day', placeholder: 'e.g. Renew car insurance' },
  important: { label: 'Important date', plural: 'Important dates', short: 'Date', icon: Star, bg: 'color-mix(in srgb, var(--color-accent-strong) 15%, transparent)', fg: 'var(--color-accent-strong)', repeat: 'yearly', remind: '1w', placeholder: 'e.g. Wedding anniversary' },
};
export const KIND_ORDER: EntryKind[] = ['event', 'birthday', 'reminder', 'important'];

/* ---------- occurrences ---------- */

export interface Occurrence {
  entry: CalEntry;
  date: Date;
}

function nth(start: Date, repeat: CalRepeat, n: number): Date {
  if (repeat === 'weekly') return addDays(start, 7 * n);
  if (repeat === 'monthly') return addMonths(start, n);
  return addMonths(start, 12 * n);
}

export const repeatUnit = (r: CalRepeat, n = 1) => (r === 'weekly' ? (n === 1 ? 'week' : 'weeks') : r === 'monthly' ? (n === 1 ? 'month' : 'months') : n === 1 ? 'year' : 'years');
export const repeatLabel = (e: CalEntry) => {
  if (e.repeat === 'none') return 'Once';
  const n = e.interval && e.interval > 1 ? e.interval : 1;
  const base = n === 1 ? e.repeat[0].toUpperCase() + e.repeat.slice(1) : `Every ${n} ${repeatUnit(e.repeat, n)}`;
  return e.until ? `${base}, until ${formatDate(fromISODate(e.until), { year: true })}` : base;
};
export const timeLabel = (e: CalEntry) => (e.time ? (e.endTime ? `${formatTime(e.time)} – ${formatTime(e.endTime)}` : formatTime(e.time)) : 'All day');

/** All occurrences of one entry within [from, to] (inclusive, by day). */
export function occurrencesBetween(entry: CalEntry, from: Date, to: Date): Date[] {
  const start = fromISODate(entry.date);
  const skip = entry.exceptions?.length ? new Set(entry.exceptions) : undefined;
  const keep = (d: Date) => !skip?.has(toISODate(d));
  if (entry.repeat === 'none') return diffDays(from, start) >= 0 && diffDays(start, to) >= 0 && keep(start) ? [start] : [];
  const step = Math.max(1, Math.floor(entry.interval ?? 1));
  const until = entry.until ? fromISODate(entry.until) : undefined;
  const out: Date[] = [];
  const approx =
    entry.repeat === 'weekly'
      ? Math.floor(diffDays(start, from) / 7)
      : entry.repeat === 'monthly'
        ? (from.getFullYear() - start.getFullYear()) * 12 + from.getMonth() - start.getMonth() - 1
        : from.getFullYear() - start.getFullYear() - 1;
  const first = Math.max(0, Math.floor(approx / step));
  for (let n = first; n < first + 800; n++) {
    const d = nth(start, entry.repeat, n * step);
    if (diffDays(d, to) < 0 || (until && diffDays(d, until) < 0)) break;
    if (diffDays(from, d) >= 0 && keep(d)) out.push(d);
  }
  return out;
}

export function expand(entries: CalEntry[], from: Date, to: Date): Occurrence[] {
  return entries
    .flatMap((entry) => occurrencesBetween(entry, from, to).map((date) => ({ entry, date })))
    .sort((a, b) => a.date.getTime() - b.date.getTime() || (a.entry.time ?? '00:00').localeCompare(b.entry.time ?? '00:00'));
}

export const upcoming = (entries: CalEntry[], days = 30) => expand(entries, today(), addDays(today(), days));

export function ageOn(entry: CalEntry, on: Date): number | undefined {
  if (entry.kind !== 'birthday' || entry.noYear) return undefined;
  const age = on.getFullYear() - fromISODate(entry.date).getFullYear();
  return age > 0 ? age : undefined;
}

export function occurrenceTitle(o: Occurrence): string {
  if (o.entry.kind !== 'birthday') return o.entry.title;
  const age = ageOn(o.entry, o.date);
  return age ? `${o.entry.title} turns ${age}` : `${o.entry.title}'s birthday`;
}

export function groupByDay(list: Occurrence[]): { date: Date; items: Occurrence[] }[] {
  const out: { date: Date; items: Occurrence[] }[] = [];
  for (const o of list) {
    const last = out[out.length - 1];
    if (last && diffDays(last.date, o.date) === 0) last.items.push(o);
    else out.push({ date: o.date, items: [o] });
  }
  return out;
}

export function searchEntries(entries: CalEntry[], q: string): CalEntry[] {
  const n = q.trim().toLowerCase();
  return n ? entries.filter((e) => [e.title, e.notes].some((v) => v.toLowerCase().includes(n))) : entries;
}

export const remindText = (r: Remind, allDay: boolean) => (r === 'none' ? 'No reminder' : r === '1w' ? '1 week before, 9:00 am' : r === '1d' ? '1 day before, 9:00 am' : allDay ? 'On the day, 9:00 am' : 'On the day, at the start time');

export const calView: { view: 'month' | 'upcoming'; month: Date | null; selected: Date | null; kind: 'all' | EntryKind } = { view: 'month', month: null, selected: null, kind: 'all' };

/* ---------- store ---------- */


let entries: CalEntry[] = [];

const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export const eventsStore = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  getSnapshot: () => entries,
  save(entry: Omit<CalEntry, 'id'> & { id?: string }) {
    if (entry.id && entries.some((e) => e.id === entry.id)) entries = entries.map((e) => (e.id === entry.id ? ({ ...entry, id: entry.id } as CalEntry) : e));
    else entries = [{ ...entry, id: crypto.randomUUID() }, ...entries];
    emit();
  },
  restore(entry: CalEntry) {
    if (entries.some((e) => e.id === entry.id)) return;
    entries = [entry, ...entries];
    emit();
  },
  remove(id: string) {
    entries = entries.filter((e) => e.id !== id);
    emit();
  },
};

export const useEvents = () => useSyncExternalStore(eventsStore.subscribe, eventsStore.getSnapshot);

registerPersisted('events', { get: () => entries, set: (v: CalEntry[]) => { entries = v; emit(); }, subscribe: eventsStore.subscribe });
