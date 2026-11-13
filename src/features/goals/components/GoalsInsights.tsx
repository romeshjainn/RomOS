import { goalCounts, useGoals } from '../data';

export default function GoalsInsights() {
  const c = goalCounts(useGoals());
  const stats = [
    { label: 'Active', value: c.active, cls: 'bg-white text-ink' },
    { label: 'Achieved this year', value: c.achievedThisYear, cls: 'bg-ok/15 text-ok-text' },
    { label: 'Paused', value: c.paused, cls: 'bg-elevated text-muted' },
  ];
  return (
    <section className="px-6 pt-6">
      <div className="grid grid-cols-3 gap-3">
        {stats.map((s) => (
          <div key={s.label} className={`rounded-[20px] border border-ink/5 p-4 shadow-card ${s.cls}`}>
            <div className="font-display text-2xl font-semibold leading-8">{s.value}</div>
            <div className="text-xs font-medium leading-4">{s.label}</div>
          </div>
        ))}
      </div>
    </section>
  );
}
