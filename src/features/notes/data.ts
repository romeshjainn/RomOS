import { registerPersisted } from '@/services/persist';
import { useSyncExternalStore } from 'react';
import { MOOD_LABELS, type Note, type NoteKind } from './types';

/* ---------- date helpers ---------- */

export const toISODate = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const fromISODate = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};
export const today = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};
export const todayISO = () => toISODate(today());
export const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
export const formatDate = (d: Date, weekday = false) =>
  d.toLocaleDateString(undefined, { ...(weekday ? { weekday: 'short' as const } : {}), day: 'numeric', month: 'short', year: 'numeric' });
export const weekdayShort = (d: Date) => d.toLocaleDateString(undefined, { weekday: 'short' });

/** Strips common Markdown so previews read as plain text. */
export const markdownToPlain = (s: string) =>
  s
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^\s*[-*+]\s+\[[ xX]\]\s+/gm, '')
    .replace(/^\s*([-*+]|\d+\.)\s+/gm, '')
    .replace(/(\*\*|__|\*|_|`)/g, '');

/* ---------- queries ---------- */

export const kindOf = (n: Note): NoteKind => n.kind ?? 'note';

export const sortNotes = (notes: Note[]): Note[] => [...notes].sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt);

export function searchNotes(notes: Note[], q: string): Note[] {
  const n = q.trim().toLowerCase();
  if (!n) return notes;
  return notes.filter((x) => {
    const fields: (string | undefined)[] = [x.title, x.body, x.category, x.language];
    if (kindOf(x) === 'journal') {
      if (x.date) {
        const d = fromISODate(x.date);
        fields.push(x.date, formatDate(d, true), d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }));
      }
      if (x.mood) fields.push(MOOD_LABELS[x.mood - 1]);
    }
    return fields.some((v) => v?.toLowerCase().includes(n));
  });
}

export const journalEntries = (notes: Note[]) => notes.filter((n) => kindOf(n) === 'journal' && n.date).sort((a, b) => b.date!.localeCompare(a.date!));
export const journalFor = (notes: Note[], date = todayISO()) => notes.find((n) => kindOf(n) === 'journal' && n.date === date);

/** Entries written on this calendar day in earlier years. */
export function onThisDay(notes: Note[], date = todayISO()): Note[] {
  const md = date.slice(5);
  return journalEntries(notes).filter((n) => n.date!.slice(5) === md && n.date !== date);
}

/** Consecutive days (ending today or yesterday) with a journal entry. */
export function journalStreak(notes: Note[]): number {
  const days = new Set(journalEntries(notes).map((n) => n.date));
  let d = today();
  if (!days.has(toISODate(d))) d = addDays(d, -1);
  let streak = 0;
  while (days.has(toISODate(d))) {
    streak++;
    d = addDays(d, -1);
  }
  return streak;
}

/* ---------- seed + store ---------- */


let notes: Note[] = [];

const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export const notesStore = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  getSnapshot: () => notes,
  save(note: Omit<Note, 'id' | 'createdAt' | 'updatedAt'> & { id?: string; createdAt?: number }) {
    const ts = Date.now();
    if (note.id && notes.some((n) => n.id === note.id)) notes = notes.map((n) => (n.id === note.id ? ({ ...n, ...note, updatedAt: ts } as Note) : n));
    else notes = [{ ...note, id: crypto.randomUUID(), createdAt: ts, updatedAt: ts }, ...notes];
    emit();
  },
  setPinned(id: string, pinned: boolean) {
    notes = notes.map((n) => (n.id === id ? { ...n, pinned } : n));
    emit();
  },
  restore(note: Note) {
    if (notes.some((n) => n.id === note.id)) return;
    notes = [note, ...notes];
    emit();
  },
  remove(id: string) {
    notes = notes.filter((n) => n.id !== id);
    emit();
  },
};

export const useNotes = () => useSyncExternalStore(notesStore.subscribe, notesStore.getSnapshot);

registerPersisted('notes', { get: () => notes, set: (v: Note[]) => { notes = v; emit(); }, subscribe: notesStore.subscribe });
