import { useEffect, useSyncExternalStore } from 'react';
import { useBackHandler } from '@/app/backStack';
import { useDragDismiss } from '@/hooks/useDragDismiss';

interface ToastItem { id: number; message: string; actionLabel?: string; onAction?: () => void }
interface ConfirmItem { title: string; message?: string; confirmLabel: string; cancelLabel: string; danger: boolean; resolve: (v: boolean) => void }

let toasts: ToastItem[] = [];
let confirmItem: ConfirmItem | null = null;
let seq = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

export function toast(message: string, opts?: { actionLabel?: string; onAction?: () => void; duration?: number }) {
  const id = ++seq;
  toasts = [...toasts.slice(-1), { id, message, actionLabel: opts?.actionLabel, onAction: opts?.onAction }];
  emit();
  setTimeout(() => dismiss(id), opts?.duration ?? (opts?.onAction ? 6000 : 4000));
}

/** Shows a toast with an Undo button. */
export const toastUndo = (message: string, onUndo: () => void) => toast(message, { actionLabel: 'Undo', onAction: onUndo });

function dismiss(id: number) {
  toasts = toasts.filter((t) => t.id !== id);
  emit();
}

export function confirmSheet(o: { title: string; message?: string; confirmLabel?: string; cancelLabel?: string; danger?: boolean }): Promise<boolean> {
  return new Promise((resolve) => {
    confirmItem?.resolve(false);
    confirmItem = { title: o.title, message: o.message, confirmLabel: o.confirmLabel ?? 'Confirm', cancelLabel: o.cancelLabel ?? 'Cancel', danger: o.danger ?? false, resolve };
    emit();
  });
}

const closeConfirm = (v: boolean) => {
  const c = confirmItem;
  confirmItem = null;
  emit();
  c?.resolve(v);
};

function ConfirmView({ c }: { c: ConfirmItem }) {
  useBackHandler(true, () => closeConfirm(false));
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeConfirm(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  const { panel, backdrop, grab } = useDragDismiss(() => closeConfirm(false));
  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center" role="alertdialog" aria-modal="true" aria-label={c.title}>
      <div ref={backdrop} onClick={() => closeConfirm(false)} className="absolute inset-0 bg-ink/30 backdrop-blur-[2px] transition-opacity duration-200 starting:opacity-0" />
      <div ref={panel} className="relative w-full max-w-[430px] rounded-t-xl bg-white px-6 pb-[calc(24px+env(safe-area-inset-bottom))] pt-3 shadow-card transition-transform duration-300 starting:translate-y-full">
        <div {...grab} className="-mx-6 -mt-3 cursor-grab px-6 pb-1 pt-3">
          <div className="mx-auto h-1 w-10 rounded-full bg-ink/15" />
        </div>
        <h2 className="pt-4 font-display text-xl font-semibold leading-7">{c.title}</h2>
        {c.message && <p className="pt-1 text-sm leading-5 text-ink/70">{c.message}</p>}
        <div className="flex flex-col gap-3 pt-6">
          <button onClick={() => closeConfirm(true)} className={`flex h-14 w-full items-center justify-center rounded-full text-base font-semibold ${c.danger ? 'bg-danger text-white' : 'bg-ink text-white'}`}>
            {c.confirmLabel}
          </button>
          <button onClick={() => closeConfirm(false)} className="flex h-12 w-full items-center justify-center rounded-full bg-canvas text-sm font-semibold text-ink">
            {c.cancelLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export function FeedbackHost() {
  useSyncExternalStore(subscribe, () => `${toasts.map((t) => t.id).join(',')}|${confirmItem ? 1 : 0}`);
  return (
    <>
      <div className="pointer-events-none fixed inset-x-0 bottom-[calc(96px+env(safe-area-inset-bottom))] z-[80] mx-auto flex w-full max-w-[430px] flex-col items-center gap-2 px-6" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className="pointer-events-auto flex w-full items-center gap-3 rounded-full bg-ink py-2 pl-5 pr-2 text-sm font-medium text-white shadow-card transition-all duration-200 starting:translate-y-2 starting:opacity-0">
            <span className="grow">{t.message}</span>
            {t.onAction && (
              <button
                onClick={() => {
                  t.onAction?.();
                  dismiss(t.id);
                }}
                className="flex h-11 shrink-0 items-center rounded-full px-4 text-sm font-semibold text-accent-soft"
              >
                {t.actionLabel}
              </button>
            )}
          </div>
        ))}
      </div>
      {confirmItem && <ConfirmView c={confirmItem} />}
    </>
  );
}
