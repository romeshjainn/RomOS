import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft, Plus, Search, Target, Trophy } from 'lucide-react';
import { GoalSheet } from '../components/GoalSheet';
import GoalsInsights from '../components/GoalsInsights';
import { ProgressRing } from '../components/ProgressRing';
import { AREAS, AREA_ORDER, daysLeft, dueLabel, goalCounts, nextStep, pace, paceTone, progress, progressText, searchGoals, useGoals } from '../data';
import type { Goal, GoalArea } from '../types';

type Filter = 'active' | GoalArea | 'achieved' | 'paused';
type Sort = 'recent' | 'due' | 'progress';

let savedSort: Sort = 'recent';
const SORTS: [Sort, string][] = [['recent', 'Recent'], ['due', 'Due date'], ['progress', 'Progress']];

export default function GoalsPage() {
  const navigate = useNavigate();
  const goals = useGoals();
  const [rawFilter, setFilter] = useState<Filter>('active');
  const [q, setQ] = useState('');
  const [sort, setSortState] = useState<Sort>(savedSort);
  const setSort = (v: Sort) => {
    savedSort = v;
    setSortState(v);
  };
  const counts = goalCounts(goals);
  const filter: Filter = !q && AREA_ORDER.includes(rawFilter as GoalArea) && !goals.some((g) => g.area === rawFilter && g.status === 'active') ? 'active' : rawFilter;
  const [viewing, setViewing] = useState<string | null>(null);

  const shown = useMemo(() => {
    const base = searchGoals(goals, q);
    const list = q.trim() ? base : filter === 'achieved' || filter === 'paused' ? base.filter((g) => g.status === filter) : base.filter((g) => g.status === 'active' && (filter === 'active' || g.area === filter));
    const due = (g: Goal) => g.targetDate ?? '9999';
    return [...list].sort((a, b) => (sort === 'due' ? due(a).localeCompare(due(b)) : sort === 'progress' ? progress(b) - progress(a) : b.createdAt - a.createdAt));
  }, [goals, q, filter, sort]);
  const view = goals.find((g) => g.id === viewing);

  const card = (g: Goal, i: number) => {
    const a = AREAS[g.area];
    const next = g.mode === 'steps' ? nextStep(g) : undefined;
    const left = daysLeft(g);
    const overdue = g.status === 'active' && left !== undefined && left < 0;
    const pc = pace(g);
    const sub = [progressText(g), g.targetDate && g.status === 'active' && left !== undefined ? dueLabel(left) : ''].filter(Boolean).join(' · ');
    return (
      <button key={g.id} onClick={() => setViewing(g.id)} className={`flex min-h-[88px] w-full items-center gap-3 py-3 text-left ${i > 0 ? 'border-t border-ink/10' : ''}`}>
        <ProgressRing value={progress(g)} size={56} stroke={6} color={a.fg}>
          {g.status === 'achieved' ? <Trophy size={20} strokeWidth={2} /> : undefined}
        </ProgressRing>
        <span className="flex min-w-0 grow flex-col gap-0.5">
          <span className="flex items-center gap-1 text-xs font-semibold" style={{ color: a.fg }}><a.icon size={12} strokeWidth={2} /> {a.label}</span>
          <span className="truncate text-base font-semibold leading-5">{g.title}</span>
          <span className={`truncate text-sm leading-5 ${overdue ? 'font-semibold text-danger' : 'text-ink/70'}`}>{sub}</span>
          {(pc || (q && g.status !== 'active')) && (
            <span className="flex items-center gap-1.5">
              {pc && <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${paceTone(pc.state)}`}>{pc.label}</span>}
              {q && g.status !== 'active' && <span className="rounded-full bg-elevated px-2 py-0.5 text-xs font-semibold text-muted">{g.status === 'achieved' ? 'Achieved' : 'Paused'}</span>}
            </span>
          )}
          {next && <span className="truncate text-xs text-accent-strong">Next: {next.title}</span>}
        </span>
      </button>
    );
  };

  const chip = (on: boolean) => `flex h-11 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors ${on ? 'bg-ink text-white' : 'border border-ink/10 bg-white text-ink'}`;

  return (
    <div className="relative mx-auto h-dvh max-w-[430px] overflow-hidden bg-canvas text-ink">
      <div className="pointer-events-none absolute -right-20 -top-28 size-80 rounded-full bg-accent-soft opacity-80 blur-3xl" />
      <div className="pointer-events-none absolute -left-28 top-64 size-72 rounded-full bg-mod-goals/15 opacity-70 blur-3xl" />

      <div className="relative h-full overflow-y-auto pb-28 [scrollbar-width:none]">
        <header className="grid grid-cols-[44px_1fr_44px] items-center gap-4 px-6 pt-6">
          <button onClick={() => navigate('/')} aria-label="Back to Home" className="flex size-11 shrink-0 items-center justify-center rounded-full border border-ink/10 bg-white shadow-sm">
            <ChevronLeft size={22} strokeWidth={2} />
          </button>
          <div className="flex flex-col items-center text-center">
            <h1 className="font-display text-title font-semibold tracking-[-0.8px]">Goals</h1>
            <p className="text-sm text-ink/70">{counts.active} active · {counts.achieved} achieved</p>
          </div>
          <span aria-hidden="true" />
        </header>

        {goals.length === 0 ? (
          <div className="flex flex-col items-center px-10 pt-24 text-center">
            <span className="flex size-16 items-center justify-center rounded-[20px] bg-white shadow-card"><Target size={30} strokeWidth={2} /></span>
            <h2 className="pt-4 font-display text-xl font-semibold">Plan your life goals</h2>
            <p className="pt-2 text-sm text-ink/70">Career, money, learning, health — set goals, break them into steps or track a number, and watch the rings fill.</p>
            <button onClick={() => navigate('/goals/new')} className="mt-6 h-12 rounded-full bg-ink px-6 text-sm font-semibold text-white">Set your first goal</button>
          </div>
        ) : (
          <>
            <GoalsInsights />

            <section className="px-6 pt-4">
              <label className="flex h-12 items-center gap-3 rounded-full border border-ink/10 bg-white px-4 shadow-sm">
                <Search size={20} strokeWidth={2} className="shrink-0 text-ink/70" />
                <input type="search" enterKeyHint="search" autoCapitalize="none" autoCorrect="off" autoComplete="off" spellCheck={false} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search goals" aria-label="Search goals" className="min-w-0 grow bg-transparent text-base outline-none placeholder:text-ink/60 [&::-webkit-search-cancel-button]:appearance-none [&::-webkit-search-decoration]:appearance-none" />
              </label>
            </section>

            <section className="px-6 pt-4">
              <div className="flex gap-2 overflow-x-auto py-1 [scrollbar-width:none] [mask-image:linear-gradient(to_right,black_calc(100%-24px),transparent)]">
                <button onClick={() => setFilter('active')} aria-pressed={filter === 'active'} className={chip(filter === 'active')}>Active</button>
                {AREA_ORDER.filter((a) => a === filter || goals.some((g) => g.area === a && g.status === 'active')).map((a) => {
                  const m = AREAS[a];
                  const on = filter === a;
                  return (
                    <button key={a} onClick={() => setFilter(a)} aria-pressed={on} className="flex h-11 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors" style={on ? { background: m.fg, color: 'var(--color-surface)' } : { background: m.bg, color: m.fg }}>
                      <m.icon size={16} strokeWidth={2} /> {m.label}
                    </button>
                  );
                })}
                <button onClick={() => setFilter('achieved')} aria-pressed={filter === 'achieved'} className={chip(filter === 'achieved')}><Trophy size={16} strokeWidth={2} /> Achieved</button>
                <button onClick={() => setFilter('paused')} aria-pressed={filter === 'paused'} className={chip(filter === 'paused')}>Paused</button>
              </div>
            </section>

            <section className="px-6 pt-1">
              <div className="flex items-center gap-1" role="group" aria-label="Sort goals">
                {SORTS.map(([k, label]) => (
                  <button key={k} onClick={() => setSort(k)} aria-pressed={sort === k} className={`h-11 rounded-full px-3 text-xs font-semibold transition-colors ${sort === k ? 'text-ink' : 'text-ink/70'}`} style={sort === k ? { background: 'color-mix(in srgb, var(--color-mod-goals) 20%, transparent)' } : undefined}>{label}</button>
                ))}
              </div>
            </section>

            <section className="px-6 pt-2">
              {filter === 'active' && !q ? (
                AREA_ORDER.map((a) => {
                  const list = shown.filter((g) => g.area === a);
                  if (!list.length) return null;
                  const m = AREAS[a];
                  return (
                    <div key={a} className="pt-4">
                      <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.8px]" style={{ color: m.fg }}><m.icon size={14} strokeWidth={2} /> {m.label} · {list.length}</span>
                      <div className="mt-2 rounded-[28px] border border-ink/5 bg-white px-4 shadow-card">{list.map(card)}</div>
                    </div>
                  );
                })
              ) : shown.length ? (
                <div className="mt-4 rounded-[28px] border border-ink/5 bg-white px-4 shadow-card">{shown.map(card)}</div>
              ) : (
                <p className="py-12 text-center text-sm text-ink/70">Nothing here yet</p>
              )}
            </section>
          </>
        )}
      </div>

      <button onClick={() => navigate(AREA_ORDER.includes(filter as GoalArea) ? `/goals/new?area=${filter}` : '/goals/new')} aria-label="New goal" className="absolute bottom-[calc(24px+env(safe-area-inset-bottom))] right-6 flex size-14 items-center justify-center rounded-full bg-ink text-white shadow-[0_12px_32px_rgba(17,17,19,0.3),inset_0_1px_0_rgba(255,255,255,0.25)]">
        <Plus size={26} strokeWidth={2} />
      </button>

      {view && <GoalSheet goal={view} onClose={() => setViewing(null)} onEdit={() => navigate(`/goals/${view.id}/edit`)} />}
    </div>
  );
}
