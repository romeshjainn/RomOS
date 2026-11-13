import { ArrowUpRight, CircleCheck, StickyNote, Target } from 'lucide-react';
import { Sheet } from '@/features/documents/components/DocumentSheet';
import { PROMOTE_LABEL, promotedExists, promotedRoute } from '../promote';
import type { PromoteKind } from '../promote';
import type { Idea } from '../types';

const OPTIONS: { kind: PromoteKind; icon: typeof Target; hint: string }[] = [
  { kind: 'task', icon: CircleCheck, hint: 'Something to do' },
  { kind: 'goal', icon: Target, hint: 'Something to work toward' },
  { kind: 'note', icon: StickyNote, hint: 'Something to write up' },
];

export function PromoteSheet({ onClose, onPick }: { onClose: () => void; onPick: (k: PromoteKind) => void }) {
  return (
    <Sheet title="Promote idea to…" label="Promote" onClose={onClose}>
      <div className="flex flex-col gap-2">
        {OPTIONS.map((o) => (
          <button key={o.kind} onClick={() => onPick(o.kind)} className="flex min-h-14 items-center gap-3 rounded-2xl border border-ink/10 bg-white px-4 text-left active:bg-canvas">
            <o.icon size={20} strokeWidth={2} className="shrink-0 text-mod-ideas" />
            <span className="flex flex-col">
              <span className="text-sm font-semibold">{PROMOTE_LABEL[o.kind]}</span>
              <span className="text-xs text-ink/70">{o.hint}</span>
            </span>
          </button>
        ))}
      </div>
    </Sheet>
  );
}

export function PromotedChip({ idea, onOpen }: { idea: Idea; onOpen: (to: string) => void }) {
  const r = idea.promotedTo;
  if (!r) return null;
  const label = `Promoted to ${PROMOTE_LABEL[r.kind]}`;
  if (!promotedExists(r)) return <span className="inline-flex h-8 items-center rounded-full bg-ok/15 px-3 text-xs font-semibold text-ok-text">{label}</span>;
  return (
    <button type="button" onClick={(e) => { e.stopPropagation(); onOpen(promotedRoute(r)); }} className="inline-flex h-11 items-center gap-1 rounded-full bg-ok/15 px-3 text-xs font-semibold text-ok-text">
      {label} <ArrowUpRight size={14} strokeWidth={2} />
    </button>
  );
}
