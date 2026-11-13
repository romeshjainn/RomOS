import { useEffect, useRef } from 'react';
import { useBackHandler } from '@/app/backStack';
import { useDialogFocus } from '@/components/common/Sheet';
import { useDragDismiss } from '@/hooks/useDragDismiss';
import { useNavigate } from 'react-router-dom';
import { CalendarPlus, CircleCheck, CreditCard, FileText, KeyRound, Landmark, Lightbulb, Link2, PenLine, Target, X } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

const options: { label: string; path: string; icon: LucideIcon; bg: string; fg: string }[] = [
  { label: 'Note', path: '/notes/new', icon: PenLine, bg: 'color-mix(in srgb, var(--color-mod-notes) 15%, transparent)', fg: 'var(--color-mod-notes)' },
  { label: 'Task', path: '/tasks/new', icon: CircleCheck, bg: 'color-mix(in srgb, var(--color-mod-tasks) 15%, transparent)', fg: 'var(--color-mod-tasks)' },
  { label: 'Event', path: '/events/new', icon: CalendarPlus, bg: 'color-mix(in srgb, var(--color-mod-events) 15%, transparent)', fg: 'var(--color-mod-events)' },
  { label: 'Goal', path: '/goals/new', icon: Target, bg: 'color-mix(in srgb, var(--color-mod-goals) 15%, transparent)', fg: 'var(--color-mod-goals)' },
  { label: 'Idea', path: '/ideas/new', icon: Lightbulb, bg: 'color-mix(in srgb, var(--color-mod-ideas) 15%, transparent)', fg: 'var(--color-mod-ideas)' },
  { label: 'Link', path: '/links/new', icon: Link2, bg: 'color-mix(in srgb, var(--color-mod-links) 15%, transparent)', fg: 'var(--color-mod-links)' },
  { label: 'Document', path: '/documents/new', icon: FileText, bg: 'color-mix(in srgb, var(--color-mod-docs) 15%, transparent)', fg: 'var(--color-mod-docs)' },
  { label: 'Login', path: '/vault/new', icon: KeyRound, bg: 'color-mix(in srgb, var(--color-mod-vault) 15%, transparent)', fg: 'var(--color-mod-vault)' },
  { label: 'Bank', path: '/money/banks/new', icon: Landmark, bg: 'color-mix(in srgb, var(--color-mod-money) 15%, transparent)', fg: 'var(--color-mod-money)' },
  { label: 'Card', path: '/money/cards/new', icon: CreditCard, bg: 'color-mix(in srgb, var(--color-mod-notes) 15%, transparent)', fg: 'var(--color-mod-notes)' },
];

export function QuickAddSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate();
  useBackHandler(open, onClose);
  const closeRef = useRef<HTMLButtonElement>(null);
  useDialogFocus(open, closeRef);
  const { panel, backdrop, grab } = useDragDismiss(onClose);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;

  return (
    <div ref={backdrop} className="fixed inset-0 z-50 flex justify-center bg-ink/30" onClick={onClose}>
      <div className="relative mx-auto flex h-full w-full max-w-[430px] items-end">
        <div
          ref={panel}
          role="dialog"
          aria-modal="true"
          aria-label="Quick add"
          onClick={(e) => e.stopPropagation()}
          className="w-full rounded-t-xl bg-white px-6 pb-[calc(24px+env(safe-area-inset-bottom))] pt-3 shadow-[0_-12px_32px_rgba(17,17,19,0.14)]"
        >
          <div {...grab} className="-mx-6 -mt-3 cursor-grab px-6 pb-1 pt-3">
            <div className="mx-auto h-1 w-10 rounded-full bg-ink/15" />
          </div>
          <div className="flex min-h-11 items-center justify-between">
            <span className="font-display text-[17px] font-semibold">Quick add</span>
            <button
              ref={closeRef}
              aria-label="Close"
              onClick={onClose}
              className="flex size-11 items-center justify-center rounded-full bg-canvas"
            >
              <X size={22} strokeWidth={2} />
            </button>
          </div>
          <div className="mt-3 grid grid-cols-4 gap-x-3 gap-y-4">
            {options.map((o) => (
              <button
                key={o.label}
                onClick={() => {
                  onClose();
                  navigate(o.path);
                }}
                className="flex min-w-0 flex-col items-center gap-2"
              >
                <span
                  className="flex h-16 w-full items-center justify-center rounded-lg"
                  style={{ background: o.bg, color: o.fg }}
                >
                  <o.icon size={28} strokeWidth={2} />
                </span>
                <span className="block w-full truncate text-xs font-semibold">{o.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
