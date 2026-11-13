import { useState } from 'react';
import { ArrowUpRight, Pencil } from 'lucide-react';
import { Sheet } from '@/features/documents/components/DocumentSheet';
import { ideasStore } from '../data';
import { promoteIdea } from '../promote';
import type { PromoteKind } from '../promote';
import { IDEA_STATUSES, statusMeta } from '../types';
import type { Idea, IdeaStatus } from '../types';
import { PromoteSheet, PromotedChip } from './Promote';
import { Stars } from './Stars';

const STEPS: IdeaStatus[] = ['new', 'exploring', 'promoted'];

export function IdeaSheet({ idea, onClose, onEdit, navigate }: { idea: Idea; onClose: () => void; onEdit: () => void; navigate: (to: string) => void }) {
  const [promoting, setPromoting] = useState(false);
  const setStatus = (s: IdeaStatus) => {
    if (s === idea.status) return;
    if (s === 'promoted') return setPromoting(true);
    ideasStore.save({ ...idea, status: s });
  };
  const pick = (k: PromoteKind) => {
    promoteIdea(idea, k, navigate);
    setPromoting(false);
  };
  const stepIndex = STEPS.indexOf(idea.status);
  const parked = IDEA_STATUSES.find((s) => s.id === 'parked')!;

  return (
    <>
      <Sheet
        title={idea.title}
        label="Idea"
        onClose={onClose}
        footer={
          <>
            {idea.status !== 'promoted' && (
              <button onClick={() => setPromoting(true)} className="flex h-12 grow items-center justify-center gap-2 rounded-full bg-mod-ideas/15 text-sm font-semibold text-mod-ideas">
                <ArrowUpRight size={17} strokeWidth={2} /> Promote to…
              </button>
            )}
            <button onClick={onEdit} className="flex h-12 grow items-center justify-center gap-2 rounded-full bg-ink text-sm font-semibold text-white">
              <Pencil size={17} strokeWidth={2} /> Edit
            </button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-1" role="group" aria-label="Status">
            {STEPS.map((s, i) => {
              const m = statusMeta(s);
              const on = idea.status === s;
              const passed = stepIndex > i;
              return (
                <button key={s} onClick={() => setStatus(s)} aria-pressed={on} className="flex h-11 grow items-center justify-center rounded-full text-xs font-semibold transition-colors" style={on ? { background: m.fg, color: '#FFFFFF' } : passed ? { background: m.bg, color: m.fg } : { background: 'var(--color-canvas)', color: 'var(--color-muted)' }}>
                  {m.label}
                </button>
              );
            })}
          </div>
          <button onClick={() => setStatus('parked')} aria-pressed={idea.status === 'parked'} className="h-11 self-start rounded-full px-4 text-xs font-semibold" style={idea.status === 'parked' ? { background: parked.fg, color: '#FFFFFF' } : { background: parked.bg, color: parked.fg }}>
            {idea.status === 'parked' ? 'Parked' : 'Park for later'}
          </button>
          {idea.promotedTo && <PromotedChip idea={idea} onOpen={navigate} />}
          {idea.rating > 0 && <Stars value={idea.rating} size={18} />}
          {idea.details && <p className="whitespace-pre-wrap text-sm text-ink/80">{idea.details}</p>}
          {idea.tags.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {idea.tags.map((t) => <span key={t} className="text-xs font-semibold text-accent-strong">#{t}</span>)}
            </div>
          )}
        </div>
      </Sheet>
      {promoting && <PromoteSheet onClose={() => setPromoting(false)} onPick={pick} />}
    </>
  );
}
