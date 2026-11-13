import { decisionState, useDecisions, useIdeas } from '../data';

/** Stat row for the Ideas and Decisions views. */
export function IdeasInsights({ view }: { view: 'ideas' | 'decisions' }) {
  const ideas = useIdeas();
  const decisions = useDecisions();
  const closed = decisions.filter((d) => decisionState(d) === 'closed');
  const good = closed.filter((d) => d.verdict === 'good').length;
  const stats =
    view === 'ideas'
      ? [
          { label: 'New', value: ideas.filter((i) => i.status === 'new').length, cls: 'bg-white text-ink' },
          { label: 'Exploring', value: ideas.filter((i) => i.status === 'exploring').length, cls: 'bg-mod-ideas/15 text-mod-ideas' },
          { label: 'Promoted', value: ideas.filter((i) => i.status === 'promoted').length, cls: 'bg-ok/15 text-ok-text' },
        ]
      : [
          { label: 'Undecided', value: decisions.filter((d) => decisionState(d) === 'open').length, cls: 'bg-mod-ideas/15 text-mod-ideas' },
          { label: 'To review', value: decisions.filter((d) => decisionState(d) === 'review').length, cls: 'bg-white text-ink' },
          { label: 'Good calls', value: closed.length ? `${Math.round((good / closed.length) * 100)}%` : '—', cls: 'bg-ok/15 text-ok-text' },
        ];

  return (
    <section className="px-6 pt-4">
      <div className="grid grid-cols-3 gap-3">
        {stats.map((s) => (
          <div key={s.label} className={`rounded-[20px] border border-ink/5 p-4 shadow-card ${s.cls}`}>
            <div className="font-display text-2xl font-semibold leading-8">{s.value}</div>
            <div className="text-xs opacity-80">{s.label}</div>
          </div>
        ))}
      </div>
    </section>
  );
}
