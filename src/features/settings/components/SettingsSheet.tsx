import { useRef, useEffect, useState } from 'react';
import { useBackHandler } from '@/app/backStack';
import { Check } from 'lucide-react';

export function SettingsSheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  useBackHandler(true, onClose);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="absolute inset-0 z-40 flex items-end" role="dialog" aria-modal="true" aria-label={title}>
      <button aria-label="Close" onClick={onClose} className="absolute inset-0 bg-ink/40" />
      <div className="relative max-h-[85%] w-full overflow-y-auto rounded-t-xl bg-white px-6 pb-[calc(32px+env(safe-area-inset-bottom))] pt-3 shadow-[0_-12px_32px_rgba(17,17,19,0.14)] [scrollbar-width:none]">
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-ink/10" />
        <h3 className="mb-4 font-display text-xl font-semibold">{title}</h3>
        {children}
      </div>
    </div>
  );
}

export function OptionList({ options, value, onPick }: { options: string[]; value: string; onPick: (v: string) => void }) {
  return (
    <div className="rounded-lg bg-canvas px-4">
      {options.map((o, i) => (
        <button key={o} onClick={() => onPick(o)} className={`flex min-h-14 w-full items-center justify-between text-sm font-semibold ${i > 0 ? 'border-t border-ink/10' : ''}`}>
          {o}
          {value === o && <Check size={18} strokeWidth={2.5} className="text-ok-text" />}
        </button>
      ))}
    </div>
  );
}

export function SheetToggle({ label, sub, on, onToggle }: { label: string; sub?: string; on: boolean; onToggle: () => void }) {
  return (
    <button role="switch" aria-checked={on} onClick={onToggle} className="mt-4 flex min-h-14 w-full items-center gap-3 rounded-lg bg-canvas px-4">
      <span className="grow text-left">
        <span className="block text-sm font-semibold">{label}</span>
        {sub && <span className="block text-xs text-ink/70">{sub}</span>}
      </span>
      <span aria-hidden className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${on ? 'bg-ok' : 'bg-ink/10'}`}>
        <span className={`absolute left-0.5 top-0.5 size-6 rounded-full bg-white shadow transition-transform ${on ? 'translate-x-5' : ''}`} />
      </span>
    </button>
  );
}

export function SheetButton({ children, onClick, tone = 'primary' }: { children: React.ReactNode; onClick: () => void; tone?: 'primary' | 'ghost' | 'danger' }) {
  const cls = {
    primary: 'bg-ink text-white',
    ghost: 'bg-ink/5 text-ink',
    danger: 'bg-danger text-white',
  }[tone];
  return (
    <button onClick={onClick} className={`mt-2 flex min-h-12 w-full items-center justify-center rounded-2xl text-sm font-semibold ${cls}`}>
      {children}
    </button>
  );
}

export function PinPad({ subtitle, error, onComplete }: { subtitle: string; error?: string; onComplete: (pin: string) => void }) {
  const [pin, setPin] = useState('');

  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const onType = (raw: string) => {
    const next = raw.replace(/\D/g, '').slice(0, 6);
    if (next.length < 6) return setPin(next);
    setPin('');
    onComplete(next);
  };

  return (
    <div>
      <p className="mb-4 text-center text-sm text-ink/70">{subtitle}</p>
      <div className="mb-2 flex justify-center gap-4" aria-label={`${pin.length} of 6 digits entered`} onClick={() => inputRef.current?.focus()}>
        {Array.from({ length: 6 }).map((_, i) => (
          <span key={i} className={`size-3.5 rounded-full border-2 ${i < pin.length ? 'border-ink bg-ink' : 'border-ink/20'}`} />
        ))}
      </div>
      <p className="mb-4 h-5 text-center text-xs font-semibold text-danger" role="alert">{error}</p>
      <input
        ref={inputRef}
        value={pin}
        onChange={(e) => onType(e.target.value)}
        inputMode="numeric"
        pattern="[0-9]*"
        enterKeyHint="done"
        autoComplete="off"
        aria-label="PIN"
        className="absolute size-px opacity-0"
      />
    </div>
  );
}
