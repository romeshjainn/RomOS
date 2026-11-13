import { useMemo } from 'react';
import { KIND_ORDER, KINDS, addMonths, expand, startOfMonth, today, useEvents } from '../data';

/** This month by type. */
export default function EventsInsights() {
  const entries = useEvents();
  const month = useMemo(() => {
    const from = startOfMonth(today());
    return expand(entries, from, addMonths(from, 1)).filter((o) => o.date.getMonth() === from.getMonth());
  }, [entries]);

  return (
    <section className="px-6 pt-4">
      <div className="grid grid-cols-2 gap-2">
        {KIND_ORDER.map((k) => {
          const m = KINDS[k];
          return (
            <div key={k} className="flex min-h-14 items-center gap-3 rounded-[20px] px-4 py-2" style={{ background: m.bg, color: m.fg }}>
              <div className="font-display text-xl font-semibold leading-7 tabular-nums">{month.filter((o) => o.entry.kind === k).length}</div>
              <div className="text-sm font-semibold leading-5">{m.plural}</div>
            </div>
          );
        })}
      </div>
      <p className="pt-2 text-center text-xs text-ink/70">This month</p>
    </section>
  );
}
