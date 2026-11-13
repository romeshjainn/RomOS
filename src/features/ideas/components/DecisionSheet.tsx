import { useState } from 'react';
import { CheckCircle2, Minus, Pencil, Plus, ThumbsDown, ThumbsUp } from 'lucide-react';
import { Stars } from './Stars';
import { Sheet } from '@/features/documents/components/DocumentSheet';
import { decisionState, decisionsStore, formatDate, optionLines, relativeDay } from '../data';
import type { Decision } from '../types';

const VERDICTS: { id: NonNullable<Decision['verdict']>; label: string; icon: typeof Minus }[] = [
  { id: 'good', label: 'Good call', icon: ThumbsUp },
  { id: 'mixed', label: 'Mixed', icon: Minus },
  { id: 'bad', label: 'Wrong call', icon: ThumbsDown },
];

function Pill({ tone, children }: { tone: 'ok' | 'warn' | 'danger' | 'none'; children: React.ReactNode }) {
  const cls = { ok: 'bg-ok/15 text-ok-text', warn: 'bg-mod-ideas/15 text-mod-ideas', danger: 'bg-danger/15 text-danger', none: 'bg-canvas text-ink/70' }[tone];
  return <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${cls}`}>{children}</span>;
}

export function DecisionSheet({ decision, onClose, onEdit }: { decision: Decision; onClose: () => void; onEdit: () => void }) {
  const state = decisionState(decision);
  const [outcome, setOutcome] = useState(decision.outcome);
  const [verdict, setVerdict] = useState<Decision['verdict']>(decision.verdict);
  const dirty = outcome !== decision.outcome || verdict !== decision.verdict;

  const saveOutcome = () => {
    decisionsStore.save({ ...decision, outcome: outcome.trim(), verdict });
    onClose();
  };

  return (
    <Sheet
      title={decision.question}
      label="Decision"
      onClose={onClose}
      footer={
        <button onClick={onEdit} className="flex h-12 grow items-center justify-center gap-2 rounded-full bg-canvas text-sm font-semibold text-ink">
          <Pencil size={17} strokeWidth={2} /> Edit
        </button>
      }
    >
      <div className="flex flex-wrap gap-1.5 pb-3">
        {state === 'open' && <Pill tone="warn">Undecided</Pill>}
        {state === 'decided' && <Pill tone="ok">Decided {decision.decidedOn ? formatDate(decision.decidedOn) : ''}</Pill>}
        {state === 'review' && <Pill tone="warn">Time to review</Pill>}
        {state === 'closed' && <Pill tone={decision.verdict === 'bad' ? 'danger' : decision.verdict === 'mixed' ? 'warn' : 'ok'}>Outcome: {decision.verdict ?? 'recorded'}</Pill>}
        {decision.reviewOn && state !== 'closed' && <Pill tone="none">Review {relativeDay(decision.reviewOn)}</Pill>}
      </div>
      {decision.context && <p className="whitespace-pre-wrap pb-4 text-sm text-ink/70">{decision.context}</p>}

      <div className="flex flex-col gap-3">
        {decision.options.map((o) => {
          const chosen = o.id === decision.chosenId;
          const pros = optionLines(o.pros);
          const cons = optionLines(o.cons);
          return (
            <div key={o.id} className={`rounded-[20px] border p-4 ${chosen ? 'border-2 border-ok-text bg-ok/15' : 'border-ink/10 bg-white'}`}>
              <div className={`flex items-center gap-1.5 pb-2 text-sm font-semibold ${chosen ? 'text-ok-text' : ''}`}>
                {chosen && <CheckCircle2 size={17} strokeWidth={2} />} {o.name}
                {!!o.score && <span className="ml-auto"><Stars value={o.score} size={13} /></span>}
              </div>
              <div className="grid grid-cols-2 gap-3 text-[13px]">
                <ul className="flex flex-col gap-1">
                  {pros.map((p, i) => <li key={i} className="flex items-baseline gap-1.5"><Plus size={13} strokeWidth={2} className="shrink-0 text-ok-text" />{p}</li>)}
                  {!pros.length && <li className="text-ink/70">No pros listed</li>}
                </ul>
                <ul className="flex flex-col gap-1">
                  {cons.map((c, i) => <li key={i} className="flex items-baseline gap-1.5"><Minus size={13} strokeWidth={2} className="shrink-0 text-danger" />{c}</li>)}
                  {!cons.length && <li className="text-ink/70">No cons listed</li>}
                </ul>
              </div>
            </div>
          );
        })}
      </div>
      {decision.reasoning && <blockquote className="mt-4 rounded-2xl bg-canvas px-4 py-3 text-sm italic text-ink/80">{decision.reasoning}</blockquote>}

      {decision.chosenId && (
        <div className="flex flex-col gap-2 pt-5">
          <span className="text-xs font-semibold text-ink/70">How did it turn out?</span>
          <textarea rows={3} aria-label="Outcome" enterKeyHint="done" autoCapitalize="sentences" value={outcome} onChange={(e) => setOutcome(e.target.value)} placeholder="Looking back, was it the right call? What did you learn?" className="w-full resize-none rounded-2xl border border-ink/10 bg-white px-4 py-3 text-base outline-none focus:ring-2 focus:ring-accent-strong/30" />
          <div className="flex gap-2">
            {VERDICTS.map((v) => (
              <button key={v.id} onClick={() => setVerdict(verdict === v.id ? undefined : v.id)} aria-pressed={verdict === v.id} className={`flex h-11 grow items-center justify-center gap-1.5 rounded-full text-xs font-semibold ${verdict === v.id ? 'bg-ink text-white' : 'bg-canvas text-ink'}`}><v.icon size={15} strokeWidth={2} />{v.label}</button>
            ))}
          </div>
          {dirty && <button onClick={saveOutcome} className="h-12 rounded-full bg-ink text-sm font-semibold text-white">Save outcome</button>}
        </div>
      )}
    </Sheet>
  );
}
