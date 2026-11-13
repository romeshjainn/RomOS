import { useEffect } from 'react';
import { Trophy } from 'lucide-react';
import type { Goal } from '../types';

export function GoalReached({ goal, onClose }: { goal: Goal; onClose: () => void }) {
  useEffect(() => {
    const t = setTimeout(onClose, 5000);
    return () => clearTimeout(t);
  }, [onClose]);

  return (
    <div role="alertdialog" aria-label="Goal reached" onClick={onClose} className="fixed inset-0 z-[60] flex items-center justify-center bg-ink/50 px-6 backdrop-blur-sm transition-opacity duration-500 starting:opacity-0">
      <div className="flex w-full max-w-[382px] flex-col items-center rounded-[28px] px-6 py-10 text-center shadow-card transition-all duration-500 starting:scale-90 starting:opacity-0" style={{ background: 'var(--color-mod-goals)', color: 'var(--color-ink)' }}>
        <span className="flex size-20 items-center justify-center rounded-full bg-white/30">
          <Trophy size={40} strokeWidth={2} />
        </span>
        <h2 className="pt-5 font-display text-3xl font-semibold tracking-[-0.8px]">Goal reached</h2>
        <p className="pt-2 text-base font-semibold">{goal.title}</p>
        {goal.why && <p className="pt-3 text-sm italic opacity-80">{goal.why}</p>}
        <button onClick={onClose} className="mt-8 h-12 rounded-full bg-ink px-8 text-sm font-semibold text-white">Continue</button>
      </div>
    </div>
  );
}
