import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { modules } from '@/app/moduleRegistry';
import { useHiddenApps } from '@/features/settings/settingsStore';
import { FloatingTabBar } from '@/features/home/components/FloatingTabBar';
import { useLogins } from '@/features/vault/vaultStore';
import { bankAccounts,currentValue, inr, invested, investments, savedCards, subscribeMoney, wallets } from '@/features/money/data';
import { bucketOf, useProjects, useTasks } from '@/features/tasks/data';
import { upcoming, useEvents } from '@/features/events/data';
import { journalStreak, kindOf, useNotes } from '@/features/notes/data';
import { daysToExpiry, expiryState, useDocuments } from '@/features/documents/data';
import { AREAS, AREA_ORDER, progress, useGoals } from '@/features/goals/data';
import { IDEA_STATUSES } from '@/features/ideas/types';
import { decisionState, useDecisions, useIdeas } from '@/features/ideas/data';
import { LINK_CATEGORIES, categoryOf, useLinks } from '@/features/links/data';

const style: Record<string, { bg: string; fg: string }> = {
  vault: { bg: 'color-mix(in srgb, var(--color-mod-vault) 15%, transparent)', fg: 'var(--color-mod-vault)' },
  money: { bg: 'color-mix(in srgb, var(--color-mod-money) 15%, transparent)', fg: 'var(--color-mod-money)' },
  tasks: { bg: 'color-mix(in srgb, var(--color-mod-tasks) 15%, transparent)', fg: 'var(--color-mod-tasks)' },
  events: { bg: 'color-mix(in srgb, var(--color-mod-events) 15%, transparent)', fg: 'var(--color-mod-events)' },
  notes: { bg: 'color-mix(in srgb, var(--color-mod-notes) 15%, transparent)', fg: 'var(--color-mod-notes)' },
  documents: { bg: 'color-mix(in srgb, var(--color-mod-docs) 15%, transparent)', fg: 'var(--color-mod-docs)' },
  goals: { bg: 'color-mix(in srgb, var(--color-mod-goals) 15%, transparent)', fg: 'var(--color-mod-goals)' },
  ideas: { bg: 'color-mix(in srgb, var(--color-mod-ideas) 15%, transparent)', fg: 'var(--color-mod-ideas)' },
  links: { bg: 'color-mix(in srgb, var(--color-mod-links) 15%, transparent)', fg: 'var(--color-mod-links)' },
};

const FilterCtx = createContext('all');

type Tile = { label: string; value: string | number };
type Bar = { label: string; value: number; max: number; text?: string };

function Section({ id, tiles, bars, barsTitle, children }: { id: string; tiles: Tile[]; bars?: Bar[]; barsTitle?: string; children?: ReactNode }) {
  const navigate = useNavigate();
  const filter = useContext(FilterCtx);
  const hiddenApps = useHiddenApps();
  const m = modules.find((x) => x.id === id)!;
  if (hiddenApps.includes(id)) return null;
  if (filter !== 'all' && filter !== id) return null;
  const s = style[id];
  return (
    <section className="px-6 pt-5">
      <button onClick={() => navigate(m.path)} className="flex min-h-11 w-full items-center gap-3 text-left">
        <span className="flex size-10 items-center justify-center rounded-full" style={{ background: s.bg, color: s.fg }}>
          <m.icon size={18} strokeWidth={2} />
        </span>
        <span className="grow font-display text-lg font-semibold">{m.title}</span>
        <ChevronRight size={18} className="text-ink/70" />
      </button>
      <div className="mt-1 grid grid-cols-3 gap-2">
        {tiles.map((t) => (
          <div key={t.label} className="rounded-xl border border-ink/5 bg-white p-4 shadow-card">
            <span className="mb-2 block h-1 w-5 rounded-full" style={{ background: s.fg }} />
            <div className="truncate font-display text-xl font-semibold leading-7 text-ink">{t.value}</div>
            <div className="text-xs text-ink/70">{t.label}</div>
          </div>
        ))}
      </div>
      {bars && bars.length > 0 && (
        <div className="mt-2 flex flex-col gap-2 rounded-xl border border-ink/5 bg-white p-5 shadow-card">
          {barsTitle && <span className="text-xs font-semibold uppercase tracking-[0.8px] text-ink/70">{barsTitle}</span>}
          {bars.map((b) => (
            <div key={b.label} className="flex items-center gap-3 text-sm">
              <span className="w-24 shrink-0 truncate">{b.label}</span>
              <span className="h-2 grow overflow-hidden rounded-full bg-canvas">
                <span className="block h-full rounded-full" style={{ width: `${b.max ? (b.value / b.max) * 100 : 0}%`, background: s.fg }} />
              </span>
              <b className="w-14 text-right font-semibold">{b.text ?? b.value}</b>
            </div>
          ))}
        </div>
      )}
      {children}
    </section>
  );
}

const bars = (rows: [string, number][]): Bar[] => {
  const max = Math.max(0, ...rows.map((r) => r[1]));
  return rows.map(([label, value]) => ({ label, value, max }));
};

export default function InsightsPage() {
  const [filter, setFilter] = useState('all');
  const hiddenApps = useHiddenApps();
  const logins = useLogins();
  const tasks = useTasks();
  const projects = useProjects();
  const events = useEvents();
  const notes = useNotes();
  const docs = useDocuments();
  const goals = useGoals();
  const ideas = useIdeas();
  const decisions = useDecisions();
  const links = useLinks();

  const v = useMemo(() => {
    const counts = new Map<string, number>();
    for (const l of logins) if (l.password) counts.set(l.password, (counts.get(l.password) ?? 0) + 1);
    return { reused: logins.filter((l) => l.password && (counts.get(l.password) ?? 0) > 1).length, no2fa: logins.filter((l) => !l.twoFA).length };
  }, [logins]);

  const [moneyVersion, setMoneyVersion] = useState(0);
  useEffect(() => subscribeMoney(() => setMoneyVersion((n) => n + 1)), []);
  const money = useMemo(() => {
    const cash = bankAccounts.reduce((a, b) => a + b.balance, 0) + wallets.reduce((a, b) => a + b.balance, 0);
    const inv = investments.reduce((a, i) => a + currentValue(i), 0);
    const cost = investments.reduce((a, i) => a + invested(i), 0);
    const credit = savedCards.filter((c) => c.type === 'Credit');
    const used = credit.reduce((a, c) => a + (c.outstanding ?? 0), 0);
    const limit = credit.reduce((a, c) => a + (c.limit ?? 0), 0);
    return { cash, inv, gain: cost ? ((inv - cost) / cost) * 100 : 0, used, limit };
  }, [moneyVersion]);

  const t = useMemo(() => {
    const open = tasks.filter((x) => !x.done);
    const byProject = projects.map((p) => [p.name, open.filter((x) => x.projectId === p.id).length] as [string, number]).filter((r) => r[1] > 0);
    return {
      open: open.length,
      overdue: open.filter((x) => bucketOf(x) === 'overdue').length,
      today: open.filter((x) => bucketOf(x) === 'today').length,
      byProject: byProject.sort((a, b) => b[1] - a[1]).slice(0, 4),
    };
  }, [tasks, projects]);

  const e = useMemo(() => {
    const month = upcoming(events, 30);
    return { week: upcoming(events, 7).length, month: month.length, birthdays: month.filter((o) => o.entry.kind === 'birthday').length };
  }, [events]);

  const n = useMemo(() => {
    const byCat = new Map<string, number>();
    for (const x of notes.filter((y) => kindOf(y) === 'note')) byCat.set(x.category, (byCat.get(x.category) ?? 0) + 1);
    return {
      notes: notes.filter((x) => kindOf(x) === 'note').length,
      snippets: notes.filter((x) => kindOf(x) === 'snippet').length,
      streak: journalStreak(notes),
      byCat: [...byCat.entries()].sort((a, b) => b[1] - a[1]),
    };
  }, [notes]);

  const d = useMemo(() => {
    const nearest = docs.map(daysToExpiry).filter((x): x is number => x !== undefined && x >= 0).sort((a, b) => a - b)[0];
    return { expired: docs.filter((x) => expiryState(x) === 'expired').length, soon: docs.filter((x) => expiryState(x) === 'soon').length, nearest };
  }, [docs]);

  const g = useMemo(() => {
    const active = goals.filter((x) => x.status === 'active');
    const avgOf = (list: typeof active) => Math.round((list.reduce((a, x) => a + progress(x), 0) / Math.max(1, list.length)) * 100);
    return {
      active: active.length,
      achieved: goals.filter((x) => x.status === 'achieved').length,
      avg: avgOf(active),
      byArea: AREA_ORDER.map((a) => ({ label: AREAS[a].label, list: active.filter((x) => x.area === a) }))
        .filter((r) => r.list.length > 0)
        .map((r) => ({ label: r.label, value: avgOf(r.list), max: 100, text: `${avgOf(r.list)}%` })),
    };
  }, [goals]);

  const l = useMemo(
    () => LINK_CATEGORIES.map((c) => [c.label, links.filter((x) => categoryOf(x) === c.id).length] as [string, number]).filter((r) => r[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 4),
    [links],
  );

  return (
    <div className="relative mx-auto h-dvh max-w-[430px] overflow-hidden bg-canvas text-ink">
      <div className="pointer-events-none absolute -right-20 -top-28 size-80 rounded-full bg-accent-soft opacity-80 blur-3xl" />

      <div className="relative h-full overflow-y-auto pb-36 [scrollbar-width:none]">
        <header className="px-6 pt-6">
          <h1 className="font-display text-title font-semibold tracking-[-0.8px]">Insights</h1>
          <p className="text-sm text-ink/70">A pulse on every part of your life</p>
        </header>

        <div className="sticky top-0 z-10 -mb-1 mt-3 flex gap-2 overflow-x-auto bg-canvas/85 px-6 py-2 backdrop-blur [scrollbar-width:none]" role="tablist" aria-label="Filter insights by app">
          {[{ id: 'all', title: 'All', icon: null }, ...modules.filter((x) => x.id in style && !hiddenApps.includes(x.id))].map((x) => {
            const on = filter === x.id;
            return (
              <button
                key={x.id}
                role="tab"
                aria-selected={on}
                onClick={() => setFilter(x.id)}
                className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border border-ink/10 px-4 text-sm font-semibold transition-colors"
                style={on ? { background: 'var(--color-ink)', color: '#fff', borderColor: 'transparent' } : { background: '#fff' }}
              >
                {x.icon && <x.icon size={14} strokeWidth={2} />}
                {x.title}
              </button>
            );
          })}
        </div>

        <FilterCtx.Provider value={filter}>
        <Section id="vault" tiles={[{ label: 'Logins', value: logins.length }, { label: 'Reused passwords', value: v.reused }, { label: 'No 2FA', value: v.no2fa }]} />
        <Section
          id="money"
          tiles={[{ label: 'Cash & wallets', value: inr(money.cash) }, { label: 'Invested', value: inr(money.inv) }, { label: 'Returns', value: `${money.gain >= 0 ? '+' : ''}${money.gain.toFixed(1)}%` }]}
          barsTitle="Credit used"
          bars={[{ label: `${inr(money.used)} of ${inr(money.limit)}`, value: money.used, max: money.limit, text: `${money.limit ? Math.round((money.used / money.limit) * 100) : 0}%` }]}
        />
        <Section id="tasks" tiles={[{ label: 'Open', value: t.open }, { label: 'Overdue', value: t.overdue }, { label: 'Due today', value: t.today }]} barsTitle="Open by project" bars={bars(t.byProject)} />
        <Section id="events" tiles={[{ label: 'This week', value: e.week }, { label: 'Next 30 days', value: e.month }, { label: 'Birthdays', value: e.birthdays }]} />
        <Section id="notes" tiles={[{ label: 'Notes', value: n.notes }, { label: 'Snippets', value: n.snippets }, { label: 'Journal streak', value: `${n.streak}d` }]} barsTitle="Notes by category" bars={bars(n.byCat)} />
        <Section id="documents" tiles={[{ label: 'Expired', value: d.expired }, { label: 'Expiring soon', value: d.soon }, { label: 'Next expiry', value: d.nearest === undefined ? '—' : `${d.nearest}d` }]} />
        <Section id="goals" tiles={[{ label: 'Active', value: g.active }, { label: 'Achieved', value: g.achieved }, { label: 'Avg progress', value: `${g.avg}%` }]} barsTitle="Progress by area" bars={g.byArea} />
        <Section
          id="ideas"
          tiles={[{ label: 'Ideas', value: ideas.length }, { label: 'Exploring', value: ideas.filter((i) => i.status === 'exploring').length }, { label: 'Open decisions', value: decisions.filter((x) => decisionState(x) === 'open').length }]}
          barsTitle="Ideas by status"
          bars={bars(IDEA_STATUSES.map((s) => [s.label, ideas.filter((i) => i.status === s.id).length] as [string, number]).filter((r) => r[1] > 0))}
        />
        <Section id="links" tiles={[{ label: 'Saved', value: links.length }, { label: 'Pinned', value: links.filter((x) => x.pinned).length }, { label: 'Categories', value: l.length }]} barsTitle="Top categories" bars={bars(l)} />
        </FilterCtx.Provider>
      </div>

      <FloatingTabBar current="insights" />
    </div>
  );
}
