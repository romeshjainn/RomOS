import { formatValue } from '../data';
import type { Goal } from '../types';

function Sparkline({ values, color }: { values: number[]; color: string }) {
  const w = 120;
  const h = 32;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * w},${h - 3 - ((v - min) / span) * (h - 6)}`).join(' ');
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} role="img" aria-label="Progress trend" className="shrink-0">
      <polyline points={pts} fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ProgressHistory({ goal, color }: { goal: Goal; color: string }) {
  const log = goal.log ?? [];
  if (!log.length) return null;
  const recent = log.slice(-5).reverse();
  const values = log.slice(-24).map((l) => l.value);
  const fmt = (v: number) => (goal.mode === 'number' ? formatValue(goal, v) : `${v} of ${goal.steps.length} steps`);
  return (
    <div className="pt-5">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-[0.8px] text-ink/70">Recent progress</span>
        {goal.mode === 'number' && values.length > 1 && <Sparkline values={values} color={color} />}
      </div>
      <ul className="mt-2 rounded-[20px] border border-ink/5 px-4">
        {recent.map((l, i) => (
          <li key={`${l.at}-${i}`} className={`flex flex-col py-2.5 ${i > 0 ? 'border-t border-ink/10' : ''}`}>
            <span className="flex items-baseline justify-between gap-3 text-sm">
              <span className="font-semibold">{fmt(l.value)}</span>
              <span className="shrink-0 text-xs text-ink/70">{new Date(l.at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</span>
            </span>
            {l.note && <span className="text-xs text-ink/70">{l.note}</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}
