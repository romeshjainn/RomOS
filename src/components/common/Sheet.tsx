import { useEffect, useRef } from 'react';
import type { ReactNode, RefObject } from 'react';
import { X } from 'lucide-react';
import { useBackHandler } from '@/app/backStack';

/** Moves focus into the dialog on open and restores it to the previously focused element on close. */
export function useDialogFocus(active: boolean, ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!active) return;
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    return () => prev?.focus?.();
  }, [active, ref]);
}

export function Sheet({ title, label, onClose, children, footer }: { title: string; label: string; onClose: () => void; children: ReactNode; footer?: ReactNode }) {
  useBackHandler(true, onClose);
  const closeRef = useRef<HTMLButtonElement>(null);
  useDialogFocus(true, closeRef);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center" role="dialog" aria-modal="true" aria-label={title}>
      <div onClick={onClose} className="absolute inset-0 bg-ink/30 backdrop-blur-[2px] transition-opacity duration-300 starting:opacity-0" />
      <div className="relative max-h-[92dvh] w-full max-w-[430px] overflow-y-auto rounded-t-xl bg-white px-6 pb-[calc(32px+env(safe-area-inset-bottom))] pt-3 shadow-card transition-transform duration-300 [scrollbar-width:none] starting:translate-y-full">
        <div className="mx-auto h-1 w-10 rounded-full bg-ink/15" />
        <div className="flex items-center justify-between pt-3">
          <span className="text-xs font-semibold uppercase tracking-[0.8px] text-ink/70">{label}</span>
          <button ref={closeRef} onClick={onClose} aria-label="Close" className="flex size-11 items-center justify-center rounded-full bg-canvas text-ink">
            <X size={20} strokeWidth={2} />
          </button>
        </div>
        <h2 className="font-display text-2xl font-semibold leading-8 tracking-[-0.5px]">{title}</h2>
        <div className="pt-4">{children}</div>
        {footer && <div className="flex gap-3 pt-6">{footer}</div>}
      </div>
    </div>
  );
}
