import { useEffect, useRef } from 'react';
import { Flame, PenLine } from 'lucide-react';
import { addDays, formatDate, fromISODate, journalEntries, journalFor, journalStreak, onThisDay, toISODate, today, weekdayShort } from '../data';
import { MOODS, type Note } from '../types';
import { NoteRow } from './NoteRow';

const card = 'rounded-[28px] border border-ink/5 bg-white px-4 shadow-card';
const label = 'text-xs font-semibold uppercase tracking-[0.8px] text-ink/70';

/** Journal tab: 7-day strip, today's entry, streak, "on this day", then all entries. */
export function JournalView({ notes, onOpen, onWrite }: { notes: Note[]; onOpen: (id: string) => void; onWrite: (date: string) => void }) {
  const entries = journalEntries(notes);
  const todayEntry = journalFor(notes);
  const streak = journalStreak(notes);
  const past = onThisDay(notes);
  const strip = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (strip.current) strip.current.scrollLeft = strip.current.scrollWidth;
  }, []);
  const days = Array.from({ length: 7 }, (_, i) => addDays(today(), i - 6));

  return (
    <section className="px-6 pt-4">
      <div ref={strip} className="-mx-6 flex gap-1.5 overflow-x-auto px-6 py-1 [scrollbar-width:none]">
        {days.map((d) => {
          const iso = toISODate(d);
          const e = journalFor(notes, iso);
          const isToday = iso === toISODate(today());
          return (
            <button
              key={iso}
              onClick={() => (e ? onOpen(e.id) : onWrite(iso))}
              aria-label={`${formatDate(d)}${e ? ' — has entry' : ' — write'}`}
              className={`flex min-h-[64px] min-w-[48px] shrink-0 grow flex-col items-center justify-center gap-1 rounded-2xl py-2 text-ink/70 ${e ? 'bg-mod-notes/15 text-ink' : 'border border-ink/10 bg-white'} ${isToday ? 'ring-2 ring-ink/70' : ''}`}
            >
              <span className="text-xs font-semibold">{weekdayShort(d)}</span>
              <span className="text-base font-semibold leading-6">{e ? (e.mood ? MOODS[e.mood - 1] : '•') : d.getDate()}</span>
            </button>
          );
        })}
      </div>

      <div className={`${card} mt-4 flex items-center gap-3 py-4`}>
        <div className="min-w-0 grow">
          <div className="text-base font-semibold">{todayEntry ? "Today's entry is written" : 'How was today?'}</div>
          <div className="flex items-center gap-1 text-sm text-ink/70">
            {streak > 0 ? <><Flame size={14} strokeWidth={2} className="text-mod-notes" /> {streak}-day streak</> : 'Start a streak — one line is enough'}
          </div>
        </div>
        <button onClick={() => (todayEntry ? onOpen(todayEntry.id) : onWrite(toISODate(today())))} className={`flex h-11 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-semibold ${todayEntry ? 'bg-canvas text-ink' : 'bg-ink text-white'}`}>
          <PenLine size={17} strokeWidth={2} /> {todayEntry ? 'Open' : 'Write'}
        </button>
      </div>

      {past.length > 0 && (
        <div className="pt-5">
          <span className={label}>On this day</span>
          <div className={`${card} mt-2`}>
            {past.map((n, i) => (
              <div key={n.id}>
                <div className="pt-2 text-xs text-ink/70">{fromISODate(n.date!).getFullYear()}</div>
                <NoteRow note={n} first={i === 0} onOpen={() => onOpen(n.id)} />
              </div>
            ))}
          </div>
        </div>
      )}

      {entries.length > 0 && (
        <div className="pt-5">
          <span className={label}>All entries · {entries.length}</span>
          <div className={`${card} mt-2`}>{entries.map((n, i) => <NoteRow key={n.id} note={n} first={i === 0} onOpen={() => onOpen(n.id)} />)}</div>
        </div>
      )}
    </section>
  );
}
