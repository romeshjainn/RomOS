import { Star } from 'lucide-react';

/** 0–5 star rating; tap the current value again to clear. Read-only when onChange is omitted. */
export function Stars({ value, onChange, size = 22 }: { value: number; onChange?: (v: number) => void; size?: number }) {
  return (
    <span className="inline-flex gap-0.5" role={onChange ? 'radiogroup' : 'img'} aria-label={`${value} of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => {
        const on = n <= value;
        const icon = <Star size={size} strokeWidth={2} fill={on ? 'currentColor' : 'none'} />;
        const cls = on ? 'text-mod-ideas' : 'text-ink/25';
        return onChange ? (
          <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n} star${n > 1 ? 's' : ''}`} className={`flex size-11 items-center justify-center ${cls}`} onClick={() => onChange(value === n ? 0 : n)}>
            {icon}
          </button>
        ) : (
          <span key={n} className={cls}>{icon}</span>
        );
      })}
    </span>
  );
}
