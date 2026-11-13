import { useMemo } from 'react';
import { addDays, journalEntries, journalStreak, kindOf, toISODate, today } from '../data';
import { MOODS, type Note } from '../types';

/** Stat tiles (notes, code, journal streak, average mood) and notes-by-category bars. */
export default function NotesInsights({ notes }: { notes: Note[] }) {
  const stats = useMemo(() => {
    const since = toISODate(addDays(today(), -30));
    const moods = journalEntries(notes).filter((n) => n.date! >= since && n.mood).map((n) => n.mood!);
    return {
      notes: notes.filter((n) => kindOf(n) === 'note').length,
      snippets: notes.filter((n) => kindOf(n) === 'snippet').length,
      streak: journalStreak(notes),
      avgMood: moods.length ? Math.round(moods.reduce((a, b) => a + b, 0) / moods.length) : 0,
    };
  }, [notes]);
  const byCat = useMemo(() => {
    const m = new Map<string, number>();
    for (const n of notes.filter((x) => kindOf(x) === 'note')) m.set(n.category, (m.get(n.category) ?? 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [notes]);

  const tiles = [
    { label: 'Notes', value: stats.notes, cls: 'bg-white text-ink' },
    { label: 'Code', value: stats.snippets, cls: 'bg-ok/15 text-ok-text' },
    { label: 'Streak', value: `${stats.streak}d`, cls: 'bg-mod-ideas/15 text-mod-ideas' },
    { label: 'Mood', value: stats.avgMood ? MOODS[stats.avgMood - 1] : '—', cls: 'bg-mod-notes/15 text-mod-notes' },
  ];

  return (
    <section className="px-6 pt-4">
      <div className="grid grid-cols-2 gap-2 min-[400px]:grid-cols-4">
        {tiles.map((t) => (
          <div key={t.label} className={`rounded-[20px] border border-ink/5 p-3 shadow-card ${t.cls}`}>
            <div className="font-display text-xl font-semibold leading-7">{t.value}</div>
            <div className="text-xs opacity-80">{t.label}</div>
          </div>
        ))}
      </div>
      {byCat.length > 0 && (
        <div className="mt-3 flex flex-col gap-2 rounded-[20px] border border-ink/5 bg-white p-4 shadow-card">
          <span className="text-xs font-semibold uppercase tracking-[0.8px] text-ink/70">Notes by category</span>
          {byCat.map(([cat, n]) => (
            <div key={cat} className="flex items-center gap-3 text-sm">
              <span className="w-24 shrink-0 truncate">{cat}</span>
              <span className="h-2 grow overflow-hidden rounded-full bg-canvas">
                <span className="block h-full rounded-full bg-mod-notes" style={{ width: `${(n / byCat[0][1]) * 100}%` }} />
              </span>
              <b className="w-5 text-right font-semibold">{n}</b>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
