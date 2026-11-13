import { ChevronLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import type { AppModule } from '@/types/module';

export default function ModulePlaceholderPage({ module: m }: { module: AppModule }) {
  const navigate = useNavigate();
  return (
    <div className="flex min-h-full flex-col bg-canvas px-6 pt-6 text-ink">
      <button
        onClick={() => navigate('/')}
        aria-label="Back to home"
        className="flex size-11 items-center justify-center rounded-full bg-white shadow-[inset_0_0_0_1px_rgba(17,17,19,0.08)]"
      >
        <ChevronLeft size={22} strokeWidth={2} />
      </button>
      <div className="flex grow flex-col items-center justify-center gap-2 pb-24 text-center">
        <span className="flex size-20 items-center justify-center rounded-xl bg-white shadow-card">
          <m.icon size={36} strokeWidth={2} />
        </span>
        <h1 className="mt-2 font-display text-2xl font-semibold">{m.title}</h1>
        <p className="text-sm text-ink/70">{m.description}</p>
        <p className="text-xs font-semibold uppercase tracking-[0.8px] text-ink/70">Coming soon</p>
      </div>
    </div>
  );
}
