import { BellRing, Repeat } from 'lucide-react';
import { KINDS, formatDate, groupByDay, occurrenceTitle, relativeDay, timeLabel } from '../data';
import type { Occurrence } from '../data';

function Card({ children }: { children: React.ReactNode }) {
  return <div className="mt-2 rounded-[28px] border border-ink/5 bg-white px-4 shadow-card">{children}</div>;
}

/** Occurrences grouped by day, or a single flat card (`flat`) for single-day lists. */
export function AgendaList({ items, onOpen, flat }: { items: Occurrence[]; onOpen: (id: string, date: Date) => void; flat?: boolean }) {
  const row = (o: Occurrence, i: number) => {
    const k = KINDS[o.entry.kind];
    const meta = [timeLabel(o.entry), o.entry.kind !== 'event' && k.label].filter(Boolean).join(' · ');
    return (
      <button key={`${o.entry.id}:${o.date.getTime()}`} onClick={() => onOpen(o.entry.id, o.date)} className={`flex min-h-[68px] w-full items-center gap-3 py-3 text-left ${i > 0 ? 'border-t border-ink/10' : ''}`}>
        <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl" style={{ background: k.bg, color: k.fg }}>
          <k.icon size={22} strokeWidth={2} />
        </span>
        <span className="flex min-w-0 grow flex-col gap-0.5">
          <span className="truncate text-base font-semibold leading-5">{occurrenceTitle(o)}</span>
          <span className="truncate text-sm leading-5 text-ink/70">{meta}</span>
        </span>
        <span className="flex shrink-0 gap-1.5 text-ink/70">
          {o.entry.repeat !== 'none' && <Repeat size={14} strokeWidth={2} aria-label={`Repeats ${o.entry.repeat}`} />}
          {o.entry.remind !== 'none' && <BellRing size={14} strokeWidth={2} aria-label="Reminder on" />}
        </span>
      </button>
    );
  };

  if (flat) return <Card>{items.map(row)}</Card>;
  return (
    <>
      {groupByDay(items).map((g) => (
        <div key={g.date.getTime()} className="pt-4">
          <span className="flex items-center justify-between text-xs font-semibold uppercase tracking-[0.8px] text-ink/70">
            <span>{relativeDay(g.date)}</span>
            <span className="normal-case tracking-normal">{formatDate(g.date, { weekday: true })}</span>
          </span>
          <Card>{g.items.map(row)}</Card>
        </div>
      ))}
    </>
  );
}
