import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChartNoAxesColumn, House, Plus, Search, User } from 'lucide-react';
import { QuickAddSheet } from './QuickAddSheet';

const tabs: { id: string; label: string; icon: typeof House; path?: string }[] = [
  { id: 'home', label: 'Home', icon: House, path: '/' },
  { id: 'search', label: 'Search', icon: Search, path: '/search' },
  { id: 'insights', label: 'Insights', icon: ChartNoAxesColumn, path: '/insights' },
  { id: 'profile', label: 'Profile', icon: User, path: '/settings' },
];

export function FloatingTabBar({ current = 'home' }: { current?: 'home' | 'search' | 'insights' | 'profile' }) {
  const navigate = useNavigate();
  const [addOpen, setAddOpen] = useState(false);
  const [home, search, insights, profile] = tabs;
  const items = [home, search, null, insights, profile];

  return (
    <>
    <QuickAddSheet open={addOpen} onClose={() => setAddOpen(false)} />
    <nav aria-label="Main" className="pointer-events-none absolute inset-x-0 bottom-0 px-6 pb-[calc(24px+env(safe-area-inset-bottom))]">
      <div className="glass pointer-events-auto flex h-[66px] items-center justify-between rounded-[28px] px-2.5 shadow-[0_14px_36px_rgba(60,80,130,0.18)]">
        {items.map((tab) =>
          tab ? (
            <button
              key={tab.id}
              aria-label={tab.id === 'insights' ? 'Stats' : tab.label}
              onClick={() => tab.path && navigate(tab.path, { replace: true })}
              aria-current={tab.id === current ? 'page' : undefined}
              className={`flex h-12 w-[60px] flex-col items-center justify-center gap-0.5 rounded-[19px] text-[12px] font-medium ${tab.id === current ? 'bg-[#e3eefc] text-[#1d3a7a]' : 'text-navy/60'}`}
            >
              <tab.icon size={22} strokeWidth={2} fill={tab.id === current ? 'currentColor' : 'none'} />
              {tab.id === 'insights' ? 'Stats' : tab.label}
            </button>
          ) : (
            <button
              key="add"
              aria-label="Quick add"
              onClick={() => setAddOpen(true)}
              className="-mt-5 flex size-[58px] shrink-0 items-center justify-center rounded-full bg-navy text-white shadow-[0_10px_24px_rgba(60,110,230,0.45),inset_0_1px_0_rgba(255,255,255,0.25)]"
            >
              <Plus size={28} strokeWidth={2} />
            </button>
          ),
        )}
      </div>
    </nav>
    </>
  );
}
