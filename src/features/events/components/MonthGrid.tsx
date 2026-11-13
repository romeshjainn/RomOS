import { useMemo, useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { KINDS, WEEKDAYS_SHORT, addDays, addMonths, diffDays, expand, formatMonth, sameDay, startOfMonth, today, weekdayMon } from '../data';
import type { CalEntry } from '../types';

/** Monday-first month grid with up to three coloured dots and a count per day. */
export function MonthGrid({ month, onMonth, selected, onSelect, entries }: { month: Date; onMonth: (d: Date) => void; selected: Date; onSelect: (d: Date) => void; entries: CalEntry[] }) {
  const first = startOfMonth(month);
  const gridStart = addDays(first, -weekdayMon(first));
  const days = useMemo(() => Array.from({ length: 42 }, (_, i) => addDays(gridStart, i)), [gridStart.getTime()]); // eslint-disable-line react-hooks/exhaustive-deps
  const info = useMemo(() => {
    const map = new Map<number, { dots: string[]; count: number }>();
    for (const o of expand(entries, days[0], days[41])) {
      const k = diffDays(days[0], o.date);
      const cur = map.get(k) ?? { dots: [], count: 0 };
      const c = KINDS[o.entry.kind].fg;
      if (cur.dots.length < 3 && !cur.dots.includes(c)) cur.dots.push(c);
      cur.count++;
      map.set(k, cur);
    }
    return map;
  }, [entries, days]);
  const t = today();
  const nav = 'flex size-11 items-center justify-center rounded-full bg-canvas text-ink';
  const touch = useRef<{ x: number; y: number } | null>(null);

  const onTouchEnd = (e: React.TouchEvent) => {
    const s = touch.current;
    touch.current = null;
    if (!s) return;
    const dx = e.changedTouches[0].clientX - s.x;
    const dy = e.changedTouches[0].clientY - s.y;
    if (Math.abs(dx) >= 50 && Math.abs(dx) > Math.abs(dy) * 1.5) onMonth(addMonths(first, dx < 0 ? 1 : -1));
  };

  return (
    <div className="rounded-[28px] border border-ink/5 bg-white p-2 shadow-card">
      <div className="flex items-center justify-between px-1">
        <button className={nav} aria-label="Previous month" onClick={() => onMonth(addMonths(first, -1))}><ChevronLeft size={20} strokeWidth={2} /></button>
        <button onClick={() => { onMonth(startOfMonth(t)); onSelect(t); }} title="Jump to today" className="min-h-11 rounded-full px-3 py-2 font-display text-base font-semibold">{formatMonth(first)}</button>
        <button className={nav} aria-label="Next month" onClick={() => onMonth(addMonths(first, 1))}><ChevronRight size={20} strokeWidth={2} /></button>
      </div>
      <div className="flex touch-pan-y flex-col gap-0.5 pt-2" role="grid" onTouchStart={(e) => { touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; }} onTouchEnd={onTouchEnd}>
        <div className="grid grid-cols-7 gap-0.5" role="row">
          {WEEKDAYS_SHORT.map((w) => <span key={w} role="columnheader" aria-label={w} className="py-1.5 text-center text-xs font-semibold text-ink/70">{w.slice(0, 2)}</span>)}
        </div>
        {Array.from({ length: 6 }, (_, r) => (
          <div key={r} className="grid grid-cols-7 gap-0.5" role="row">
            {days.slice(r * 7, r * 7 + 7).map((d, j) => {
              const i = r * 7 + j;
              const sel = sameDay(d, selected);
              const isToday = sameDay(d, t);
              const out = d.getMonth() !== first.getMonth();
              const c = info.get(i);
              return (
                <button
                  key={i}
                  role="gridcell"
                  aria-selected={sel}
                  aria-label={c ? `${d.toDateString()}, ${c.count} ${c.count === 1 ? 'entry' : 'entries'}` : d.toDateString()}
                  onClick={() => onSelect(d)}
                  className={`relative flex h-12 min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl text-sm tabular-nums transition-colors ${sel ? 'bg-ink text-white' : isToday ? 'bg-mod-events/15 font-bold text-mod-events' : out ? 'text-ink/55' : 'text-ink'}`}
                >
                  <span>{d.getDate()}</span>
                  {c && c.count > 1 && <span aria-hidden="true" className={`absolute right-1 top-0.5 text-xs font-semibold leading-3 ${sel ? 'text-white/80' : 'text-ink/70'}`}>{c.count}</span>}
                  <i className="flex h-[5px] gap-[3px]">{(c?.dots ?? []).map((col) => <b key={col} className="size-[5px] rounded-full" style={{ background: sel ? '#FFFFFF' : col }} />)}</i>
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
