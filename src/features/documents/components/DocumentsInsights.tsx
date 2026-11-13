import { daysToExpiry, expiryState, useDocuments } from '../data';

/** Stat row: total, expiring within 60 days, expired. */
export default function DocumentsInsights() {
  const docs = useDocuments();
  const stats = [
    { label: 'Documents', value: docs.length, cls: 'bg-white text-ink' },
    { label: 'Expiring ≤60d', value: docs.filter((d) => expiryState(d) === 'soon').length, cls: 'bg-warn/20 text-warn-text' },
    { label: 'Expired', value: docs.filter((d) => expiryState(d) === 'expired').length, cls: 'bg-danger/15 text-danger' },
  ];
  const next = docs.filter((d) => d.expiryDate && !d.renewedOn && daysToExpiry(d)! >= 0).sort((a, b) => a.expiryDate!.localeCompare(b.expiryDate!))[0];

  return (
    <section className="px-6 pt-4">
      <div className="grid grid-cols-3 gap-3">
        {stats.map((s) => (
          <div key={s.label} className={`rounded-xl border border-ink/5 p-4 shadow-sm ${s.cls}`}>
            <div className="font-display text-2xl font-semibold leading-8">{s.value}</div>
            <div className="text-xs opacity-70">{s.label}</div>
          </div>
        ))}
      </div>
      {next && <p className="pt-3 text-center text-xs text-ink/70">Next expiry: {next.title} {daysToExpiry(next) === 0 ? 'today' : `in ${daysToExpiry(next)} ${daysToExpiry(next) === 1 ? 'day' : 'days'}`}</p>}
    </section>
  );
}
