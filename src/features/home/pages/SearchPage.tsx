import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowUpLeft, ChevronRight, Clock, Search, SlidersHorizontal, Star, X } from 'lucide-react';
import { modules } from '@/app/moduleRegistry';
import { useLogins } from '@/features/vault/vaultStore';
import { useDocuments, expiryLabel, daysToExpiry } from '@/features/documents/data';
import { useLinks, domainOf, openLink } from '@/features/links/data';
import { useTasks, useProjects } from '@/features/tasks/data';
import { useEvents, formatDate as formatEventDate, fromISODate } from '@/features/events/data';
import { useNotes, markdownToPlain } from '@/features/notes/data';
import { useGoals, progressText } from '@/features/goals/data';
import { useIdeas, useDecisions } from '@/features/ideas/data';
import { bankAccounts, bankById, investments, savedCards, wallets, inr, subscribeMoney } from '@/features/money/data';
import { useHiddenApps, useHideBalances } from '@/features/settings/settingsStore';
import { FloatingTabBar } from '../components/FloatingTabBar';

const moduleStyle: Record<string, { bg: string; fg: string }> = {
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

const suggested: { label: string; app: string; query: string }[] = [
  { label: 'Due today', app: 'tasks', query: 'today' },
  { label: 'Expiring documents', app: 'documents', query: 'expir' },
  { label: 'Events', app: 'events', query: '' },
  { label: 'Pinned links', app: 'links', query: '' },
  { label: 'Subscriptions', app: 'money', query: 'sip' },
];

interface Result {
  key: string;
  app: string;
  title: string;
  sub: string;
  path: string;
  haystack: string;
  starred?: boolean;
  external?: string;
}

let recentMemory: string[] = [];
try {
  localStorage.removeItem('romos.recentSearches');
} catch {
  /* storage unavailable */
}
const loadRecent = (): string[] => recentMemory.slice(0, 6);
const saveRecent = (list: string[]) => {
  recentMemory = list;
};

const STATE_KEY = 'romos.searchState';
const loadState = (): { query: string; app: string; starredOnly: boolean } => {
  try {
    const v = JSON.parse(sessionStorage.getItem(STATE_KEY) ?? '{}');
    return { query: typeof v.query === 'string' ? v.query : '', app: typeof v.app === 'string' ? v.app : 'all', starredOnly: v.starredOnly === true };
  } catch {
    return { query: '', app: 'all', starredOnly: false };
  }
};

export default function SearchPage() {
  const navigate = useNavigate();
  const logins = useLogins();
  const docs = useDocuments();
  const links = useLinks();
  const tasks = useTasks();
  const projects = useProjects();
  const events = useEvents();
  const notes = useNotes();
  const goals = useGoals();
  const ideas = useIdeas();
  const decisions = useDecisions();

  const [saved] = useState(loadState);
  const [query, setQuery] = useState(saved.query);
  const [app, setApp] = useState(saved.app);
  const hiddenApps = useHiddenApps();
  const [starredOnly, setStarredOnly] = useState(saved.starredOnly);
  useEffect(() => {
    try {
      sessionStorage.setItem(STATE_KEY, JSON.stringify({ query, app, starredOnly }));
    } catch {
      /* storage unavailable */
    }
  }, [query, app, starredOnly]);
  const [recent, setRecent] = useState<string[]>(loadRecent);
  const hideBalances = useHideBalances();
  const [moneyVersion, setMoneyVersion] = useState(0);
  useEffect(() => subscribeMoney(() => setMoneyVersion((v) => v + 1)), []);
  const amt = (n: number) => (hideBalances ? '••••' : inr(n));

  const all = useMemo<Result[]>(() => {
    const out: Result[] = [];
    const add = (r: Omit<Result, 'haystack'>, ...fields: (string | undefined)[]) =>
      out.push({ ...r, haystack: [r.title, r.sub, ...fields].filter(Boolean).join(' ').toLowerCase() });

    logins.forEach((l) =>
      add({ key: `vault-${l.id}`, app: 'vault', title: l.name, sub: l.username, path: `/vault/${l.id}/edit`, starred: !!l.favorite }, l.url, l.category, l.notes, ...(l.linkedEmails ?? [])),
    );
    docs.forEach((d) => {
      const n = daysToExpiry(d);
      add({ key: `documents-${d.id}`, app: 'documents', title: d.title, sub: n === undefined ? d.holder : `${d.holder} · ${expiryLabel(n)}`, path: `/documents/${d.id}/edit`, starred: !!d.favorite }, d.kind, d.issuer, d.notes);
    });
    links.forEach((l) =>
      add({ key: `links-${l.id}`, app: 'links', title: l.title || l.url, sub: domainOf(l.url), path: `/links/${l.id}/edit`, starred: l.pinned, external: l.url }, l.url, l.description, l.siteName, l.author, ...l.tags),
    );
    tasks.forEach((t) => {
      const p = projects.find((x) => x.id === t.projectId);
      add({ key: `tasks-${t.id}`, app: 'tasks', title: t.title, sub: [t.done ? 'Done' : t.due ? `Due ${t.due}` : 'No date', p?.name].filter(Boolean).join(' · '), path: `/tasks/${t.id}/edit` }, t.notes, p?.name, !t.done && t.due === isoToday() ? 'today' : undefined);
    });
    events.forEach((e) =>
      add({ key: `events-${e.id}`, app: 'events', title: e.title, sub: `${e.kind[0].toUpperCase()}${e.kind.slice(1)} · ${formatEventDate(fromISODate(e.date), { year: true })}`, path: `/events/${e.id}/edit` }, e.notes, e.kind),
    );
    notes.forEach((n) =>
      add({ key: `notes-${n.id}`, app: 'notes', title: n.title || 'Untitled', sub: markdownToPlain(n.body).slice(0, 60) || n.category, path: `/notes/${n.id}/edit`, starred: n.pinned }, n.body, n.category, n.kind),
    );
    goals.forEach((g) =>
      add({ key: `goals-${g.id}`, app: 'goals', title: g.title, sub: `${g.area[0].toUpperCase()}${g.area.slice(1)} · ${progressText(g)}`, path: `/goals/${g.id}/edit` }, g.why, g.status),
    );
    ideas.forEach((i) =>
      add({ key: `ideas-${i.id}`, app: 'ideas', title: i.title, sub: `Idea · ${i.status}`, path: `/ideas/${i.id}/edit` }, i.details, ...i.tags),
    );
    decisions.forEach((d) =>
      add({ key: `decisions-${d.id}`, app: 'ideas', title: d.question, sub: 'Decision', path: `/ideas/decisions/${d.id}/edit` }, d.context, d.reasoning, d.outcome, ...d.options.map((o) => o.name)),
    );
    bankAccounts.forEach((a) => {
      const b = bankById(a.bankId, a.bankName);
      add({ key: `money-${a.id}`, app: 'money', title: `${b.name} ${a.kind}`, sub: `•• ${a.last4} · ${amt(a.balance)}`, path: `/money/banks/${a.id}/edit` }, 'account bank balance');
    });
    savedCards.forEach((c) => {
      const b = bankById(c.bankId, c.bankName);
      add({ key: `money-${c.id}`, app: 'money', title: `${b.name} ${c.product}`, sub: `${c.type} card •• ${c.last4}`, path: `/money/cards/${c.id}/edit` }, c.network, c.type, 'card');
    });
    investments.forEach((i) =>
      add({ key: `money-${i.id}`, app: 'money', title: i.name, sub: `${i.kind === 'mf' ? 'Mutual fund' : 'Stock'} · ${amt(i.qty * i.current)}`, path: `/money/investments/${i.id}/edit` }, i.code, i.sip ? 'sip subscription' : undefined),
    );
    wallets.forEach((w) => add({ key: `money-${w.id}`, app: 'money', title: w.name, sub: `${w.sub} · ${amt(w.balance)}`, path: '/money' }, 'wallet'));
    return out;
  }, [logins, docs, links, tasks, projects, events, notes, goals, ideas, decisions, hideBalances, moneyVersion]);

  const q = query.trim().toLowerCase();
  const results = useMemo(() => {
    const terms = q.split(/\s+/).filter(Boolean);
    return all.filter(
      (r) => !hiddenApps.includes(r.app) && (app === 'all' || r.app === app) && (!starredOnly || r.starred) && terms.every((t) => r.haystack.includes(t)),
    );
  }, [all, q, app, starredOnly, hiddenApps]);

  const searching = q !== '' || app !== 'all' || starredOnly;

  const remember = (term: string) => {
    const t = term.trim();
    if (!t) return;
    const next = [t, ...recent.filter((r) => r.toLowerCase() !== t.toLowerCase())].slice(0, 6);
    setRecent(next);
    saveRecent(next);
  };
  const removeRecent = (term: string) => {
    const next = recent.filter((r) => r !== term);
    setRecent(next);
    saveRecent(next);
  };
  const clearRecent = () => {
    setRecent([]);
    saveRecent([]);
  };
  const openResult = (r: Result) => {
    remember(query);
    if (r.external) void openLink(r.external);
    else navigate(r.path);
  };

  return (
    <div className="relative mx-auto h-dvh max-w-[430px] overflow-hidden bg-canvas text-ink">
      <div className="pointer-events-none absolute -right-20 -top-28 size-80 rounded-full bg-accent-soft opacity-80 blur-3xl" />
      <div className="pointer-events-none absolute -left-28 top-72 size-72 rounded-full bg-mod-links/15 opacity-70 blur-3xl" />

      <div className="relative h-full overflow-y-auto pb-36 [scrollbar-width:none]">
        <header className="px-6 pt-6">
          <h1 className="font-display text-title font-semibold tracking-[-0.8px]">Search</h1>
          <p className="text-sm text-ink/70">Find anything across all your apps</p>
        </header>

        <section className="px-6 pt-5">
          <div className="flex items-center gap-2">
            <label className="flex h-14 min-w-0 grow items-center gap-3 rounded-full border border-ink/10 bg-white px-5 shadow-sm">
              <Search size={22} strokeWidth={2} className="shrink-0 text-ink/70" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && remember(query)}
                placeholder="Search all apps"
                aria-label="Search all apps"
                type="search" enterKeyHint="search" autoCapitalize="none" autoCorrect="off" autoComplete="off" spellCheck={false}
                className="min-w-0 grow bg-transparent text-base outline-none placeholder:text-ink/60 [&::-webkit-search-cancel-button]:appearance-none [&::-webkit-search-decoration]:appearance-none"
              />
              {query && (
                <button type="button" aria-label="Clear search" onClick={() => setQuery('')} className="flex size-11 shrink-0 items-center justify-center rounded-full text-ink/70">
                  <X size={18} strokeWidth={2} />
                </button>
              )}
            </label>
            <button
              aria-label="Starred and pinned only"
              aria-pressed={starredOnly}
              onClick={() => setStarredOnly((v) => !v)}
              className={`flex size-14 shrink-0 items-center justify-center rounded-full border shadow-sm ${starredOnly ? 'border-ink bg-ink text-white' : 'border-ink/10 bg-white'}`}
            >
              <SlidersHorizontal size={21} strokeWidth={2} />
            </button>
          </div>
          {starredOnly && <p className="px-2 pt-2 text-xs font-semibold text-ink/70">Showing favorites and pinned items only</p>}
        </section>

        <section className="pt-4">
          <div className="flex gap-2 overflow-x-auto px-6 py-1 [scrollbar-width:none]">
            <button
              onClick={() => setApp('all')}
              aria-pressed={app === 'all'}
              className={`flex h-11 shrink-0 items-center rounded-full px-4 text-sm font-semibold ${app === 'all' ? 'bg-ink text-white' : 'border border-ink/10 bg-white'}`}
            >
              All apps
            </button>
            {modules.filter((m) => !hiddenApps.includes(m.id)).map((m) => {
              const s = moduleStyle[m.id];
              const on = app === m.id;
              return (
                <button
                  key={m.id}
                  onClick={() => setApp(on ? 'all' : m.id)}
                  aria-pressed={on}
                  className={`flex h-11 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-semibold ${on ? 'ring-2 ring-inset' : ''}`}
                  style={{ background: s.bg, color: s.fg, ['--tw-ring-color' as string]: s.fg }}
                >
                  <m.icon size={16} strokeWidth={2} />
                  {m.title}
                </button>
              );
            })}
          </div>
        </section>

        {searching ? (
          <section className="px-6 pt-6">
            <span className="text-xs font-semibold uppercase tracking-[0.8px] text-ink/70">
              {results.length} {results.length === 1 ? 'result' : 'results'}
            </span>
            {results.length === 0 ? (
              <div className="mt-3 flex flex-col items-center gap-2 rounded-xl border border-ink/5 bg-white px-6 py-10 text-center shadow-card">
                <Search size={28} strokeWidth={2} className="text-ink/70" />
                <p className="text-sm font-semibold">No matches{q ? ` for “${query.trim()}”` : ''}</p>
                <p className="text-xs text-ink/70">Try a different word or switch to All apps.</p>
              </div>
            ) : (
              <div className="mt-3 rounded-xl border border-ink/5 bg-white px-4 shadow-card">
                {results.map((r, i) => {
                  const s = moduleStyle[r.app];
                  const m = modules.find((x) => x.id === r.app)!;
                  return (
                    <button key={r.key} onClick={() => openResult(r)} className={`flex min-h-[68px] w-full items-center gap-3 text-left ${i > 0 ? 'border-t border-ink/10' : ''}`}>
                      <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl" style={{ background: s.bg, color: s.fg }}>
                        <m.icon size={22} strokeWidth={2} />
                      </span>
                      <span className="flex min-w-0 grow flex-col gap-0.5">
                        <span className="truncate text-sm font-semibold">{r.title}</span>
                        <span className="truncate text-xs text-ink/70">
                          {m.title} · {r.sub}
                        </span>
                      </span>
                      {r.starred && <Star size={16} strokeWidth={2} fill="currentColor" className="shrink-0 text-ink/70" />}
                      <ChevronRight size={20} className="shrink-0 text-ink/70" />
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        ) : (
          <>
            {recent.length > 0 && (
              <section className="px-6 pt-6">
                <div className="flex min-h-11 items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-[0.8px] text-ink/70">Recent searches</span>
                  <button onClick={clearRecent} className="min-h-11 text-xs font-semibold">
                    Clear
                  </button>
                </div>
                <div className="rounded-xl border border-ink/5 bg-white px-4 shadow-card">
                  {recent.map((r, i) => (
                    <div key={r} className={`flex min-h-14 items-center gap-3 ${i > 0 ? 'border-t border-ink/10' : ''}`}>
                      <button onClick={() => setQuery(r)} className="flex min-h-14 min-w-0 grow items-center gap-3 text-left">
                        <Clock size={18} strokeWidth={2} className="shrink-0 text-ink/70" />
                        <span className="truncate text-sm font-semibold">{r}</span>
                      </button>
                      <button aria-label={`Remove ${r}`} onClick={() => removeRecent(r)} className="flex size-11 items-center justify-center text-ink/70">
                        <X size={17} strokeWidth={2} />
                      </button>
                      <button aria-label={`Use ${r}`} onClick={() => setQuery(r)} className="flex size-11 items-center justify-center text-ink/70">
                        <ArrowUpLeft size={18} strokeWidth={2} />
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            )}

            <section className="px-6 pt-6">
              <span className="text-xs font-semibold uppercase tracking-[0.8px] text-ink/70">Suggested</span>
              <div className="flex flex-wrap gap-2 pt-3">
                {suggested.map((s) => {
                  const st = moduleStyle[s.app];
                  return (
                    <button
                      key={s.label}
                      onClick={() => {
                        setApp(s.app);
                        setQuery(s.query);
                        setStarredOnly(s.app === 'links');
                      }}
                      className="flex h-11 items-center gap-2 rounded-full border border-ink/10 bg-white px-4 text-sm font-semibold"
                    >
                      <span className="size-2 rounded-full" style={{ background: st.fg }} />
                      {s.label}
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="px-6 pt-6">
              <span className="text-xs font-semibold uppercase tracking-[0.8px] text-ink/70">All apps</span>
              <div className="mt-3 rounded-xl border border-ink/5 bg-white px-4 shadow-card">
                {modules.filter((m) => !hiddenApps.includes(m.id)).map((m, i) => {
                  const s = moduleStyle[m.id];
                  return (
                    <button key={m.id} onClick={() => navigate(m.path)} className={`flex min-h-[68px] w-full items-center gap-3 text-left ${i > 0 ? 'border-t border-ink/10' : ''}`}>
                      <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl" style={{ background: s.bg, color: s.fg }}>
                        <m.icon size={22} strokeWidth={2} />
                      </span>
                      <span className="flex min-w-0 grow flex-col gap-0.5">
                        <span className="text-sm font-semibold">{m.title}</span>
                        <span className="truncate text-xs text-ink/70">{m.description}</span>
                      </span>
                      <ChevronRight size={20} className="shrink-0 text-ink/70" />
                    </button>
                  );
                })}
              </div>
            </section>
          </>
        )}
      </div>

      <FloatingTabBar current="search" />
    </div>
  );
}

function isoToday() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
