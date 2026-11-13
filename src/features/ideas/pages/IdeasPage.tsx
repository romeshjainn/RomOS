import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ChevronLeft, Lightbulb, Plus, Scale, Search, Star } from 'lucide-react';
import { DecisionSheet } from '../components/DecisionSheet';
import { IdeaSheet } from '../components/IdeaSheet';
import { IdeasInsights } from '../components/IdeasExtras';
import { PromotedChip } from '../components/Promote';
import { Stars } from '../components/Stars';
import { allTags, chosenOption, decisionBalance, decisionLeader, decisionState, getIdeaSort, markdownToPlain, relativeDay, searchDecisions, searchIdeas, setIdeaSort, sortIdeas, useDecisions, useIdeas } from '../data';
import type { DecisionState, IdeaSort } from '../data';
import { IDEA_STATUSES, statusMeta } from '../types';
import type { IdeaStatus } from '../types';

type View = 'ideas' | 'decisions';

export default function IdeasPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const ideas = useIdeas();
  const decisions = useDecisions();
  const [view, setView] = useState<View>(params.get('view') === 'decisions' ? 'decisions' : 'ideas');
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<'all' | IdeaStatus>('all');
  const [tag, setTag] = useState('all');
  const [viewing, setViewing] = useState<string | null>(null);
  const [viewingIdea, setViewingIdea] = useState<string | null>(null);
  const [sort, setSortState] = useState<IdeaSort>(getIdeaSort);
  const setSort = (v: IdeaSort) => {
    setIdeaSort(v);
    setSortState(v);
  };
  const tags = allTags(ideas);

  const searching = q.trim().length > 0;
  const shownIdeas = useMemo(
    () =>
      sortIdeas(
        searchIdeas(ideas, q).filter((i) => (status === 'all' ? searching || i.status !== 'promoted' : i.status === status) && (tag === 'all' || i.tags.includes(tag))),
        sort,
      ),
    [ideas, q, status, tag, sort, searching],
  );
  const groups = useMemo(() => {
    const list = searchDecisions(decisions, q);
    const by = (s: DecisionState) => list.filter((d) => decisionState(d) === s).sort((a, b) => b.updatedAt - a.updatedAt);
    return [
      { s: 'review' as const, title: 'Time to review', list: by('review'), fg: 'var(--color-warn-text)', bg: 'color-mix(in srgb, var(--color-warn) 15%, transparent)' },
      { s: 'open' as const, title: 'Undecided', list: by('open'), fg: 'var(--color-mod-ideas)', bg: 'color-mix(in srgb, var(--color-mod-ideas) 15%, transparent)' },
      { s: 'decided' as const, title: 'Decided', list: by('decided'), fg: 'var(--color-accent-strong)', bg: 'var(--color-accent-soft)' },
      { s: 'closed' as const, title: 'Outcome recorded', list: by('closed'), fg: 'var(--color-ok-text)', bg: 'color-mix(in srgb, var(--color-ok) 15%, transparent)' },
    ].filter((g) => g.list.length);
  }, [decisions, q]);
  const viewDecision = decisions.find((d) => d.id === viewing);
  const viewIdea = ideas.find((i) => i.id === viewingIdea);

  const seg = (on: boolean) => `flex h-11 grow items-center justify-center gap-2 rounded-full text-sm font-semibold transition-colors ${on ? 'bg-ink text-white' : 'text-ink'}`;
  const chip = (on: boolean) => `flex h-11 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors ${on ? 'bg-ink text-white' : 'border border-ink/10 bg-white text-ink'}`;
  const add = () => navigate(view === 'ideas' ? '/ideas/new' : '/ideas/decisions/new');
  const empty = view === 'ideas' ? ideas.length === 0 : decisions.length === 0;

  return (
    <div className="relative mx-auto h-dvh max-w-[430px] overflow-hidden bg-canvas text-ink">
      <div className="pointer-events-none absolute -right-20 -top-28 size-80 rounded-full bg-mod-ideas/15 opacity-80 blur-3xl" />
      <div className="pointer-events-none absolute -left-28 top-64 size-72 rounded-full bg-accent-soft opacity-80 blur-3xl" />

      <div className="relative h-full overflow-y-auto pb-[calc(112px+env(safe-area-inset-bottom))] [scrollbar-width:none]">
        <header className="grid grid-cols-[44px_1fr_44px] items-center gap-4 px-6 pt-6">
          <button onClick={() => navigate('/')} aria-label="Back to Home" className="flex size-11 shrink-0 items-center justify-center rounded-full border border-ink/10 bg-white shadow-sm">
            <ChevronLeft size={22} strokeWidth={2} />
          </button>
          <div className="flex flex-col items-center text-center">
            <h1 className="font-display text-title font-semibold tracking-[-0.8px]">Ideas</h1>
            <p className="text-sm text-ink/70">{ideas.length} ideas · {decisions.length} decisions</p>
          </div>
          <span aria-hidden="true" />
        </header>

        <section className="px-6 pt-6">
          <div className="flex gap-1 rounded-full border border-ink/10 bg-white p-1 shadow-sm">
            <button onClick={() => { setView('ideas'); setQ(''); }} aria-pressed={view === 'ideas'} className={seg(view === 'ideas')}>
              <Lightbulb size={17} strokeWidth={2} /> Ideas <span className="text-xs opacity-80">{ideas.length}</span>
            </button>
            <button onClick={() => { setView('decisions'); setQ(''); }} aria-pressed={view === 'decisions'} className={seg(view === 'decisions')}>
              <Scale size={17} strokeWidth={2} /> Decisions <span className="text-xs opacity-80">{decisions.length}</span>
            </button>
          </div>
        </section>

        {empty ? (
          <div className="flex flex-col items-center px-10 pt-20 text-center">
            <span className="flex size-16 items-center justify-center rounded-[28px] bg-white shadow-card">
              {view === 'ideas' ? <Lightbulb size={30} strokeWidth={2} /> : <Scale size={30} strokeWidth={2} />}
            </span>
            <h2 className="pt-4 font-display text-xl font-semibold">{view === 'ideas' ? 'Your idea bank' : 'Decision journal'}</h2>
            <p className="pt-2 text-sm text-ink/70">
              {view === 'ideas' ? 'Capture ideas the moment they hit — rate them, tag them and track them from New to Promoted.' : 'Write down big decisions: options, pros and cons, what you chose and why — then review how it turned out.'}
            </p>
            <button onClick={add} className="mt-6 h-12 rounded-full bg-ink px-6 text-sm font-semibold text-white">{view === 'ideas' ? 'Add an idea' : 'Record a decision'}</button>
          </div>
        ) : (
          <>
            <IdeasInsights view={view} />
            <section className="px-6 pt-4">
              <label className="flex h-12 items-center gap-3 rounded-full border border-ink/10 bg-white px-4 shadow-sm">
                <Search size={20} strokeWidth={2} className="shrink-0 text-ink/70" />
                <input type="search" enterKeyHint="search" autoCapitalize="none" autoCorrect="off" autoComplete="off" spellCheck={false} value={q} onChange={(e) => setQ(e.target.value)} placeholder={view === 'ideas' ? 'Search ideas' : 'Search decisions'} aria-label="Search" className="min-w-0 grow bg-transparent text-base outline-none placeholder:text-ink/60 [&::-webkit-search-cancel-button]:appearance-none [&::-webkit-search-decoration]:appearance-none" />
              </label>
            </section>

            {view === 'ideas' ? (
              <>
                <section className="px-6 pt-4">
                  <div className="flex gap-2 overflow-x-auto py-1 [scrollbar-width:none] [mask-image:linear-gradient(to_right,black_calc(100%-24px),transparent)]">
                    <button onClick={() => setStatus('all')} aria-pressed={status === 'all'} className={chip(status === 'all')}>All open</button>
                    {IDEA_STATUSES.map((s) => {
                      const on = status === s.id;
                      return (
                        <button key={s.id} onClick={() => setStatus(s.id)} aria-pressed={on} className="flex h-11 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors" style={on ? { background: s.fg, color: '#FFFFFF' } : { background: s.bg, color: s.fg }}>
                          {s.label} <span className="text-xs opacity-80">{ideas.filter((i) => i.status === s.id).length}</span>
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex items-center gap-2 py-1" role="group" aria-label="Sort ideas">
                    <span className="text-xs font-semibold text-ink/70">Sort</span>
                    {([['rating', 'Rating'], ['newest', 'Newest'], ['updated', 'Updated']] as const).map(([id, label]) => (
                      <button key={id} onClick={() => setSort(id)} aria-pressed={sort === id} className={`h-11 shrink-0 rounded-full px-3 text-xs font-semibold ${sort === id ? 'bg-ink text-white' : 'border border-ink/10 bg-white text-ink/70'}`}>{label}</button>
                    ))}
                  </div>
                  {tags.length > 0 && (
                    <div className="flex gap-2 overflow-x-auto py-1 [scrollbar-width:none] [mask-image:linear-gradient(to_right,black_calc(100%-24px),transparent)]">
                      <button onClick={() => setTag('all')} aria-pressed={tag === 'all'} className={`h-11 shrink-0 rounded-full px-3 text-xs font-semibold ${tag === 'all' ? 'bg-ink text-white' : 'border border-ink/10 bg-white text-ink/70'}`}>All tags</button>
                      {tags.map((t) => (
                        <button key={t} onClick={() => setTag(t)} aria-pressed={tag === t} className={`h-11 shrink-0 rounded-full px-3 text-xs font-semibold ${tag === t ? 'bg-ink text-white' : 'border border-ink/10 bg-white text-ink/70'}`}>#{t}</button>
                      ))}
                    </div>
                  )}
                </section>
                <section className="px-6 pt-2">
                  {shownIdeas.length ? (
                    <div className="flex flex-col gap-3 pt-2">
                      {shownIdeas.map((i) => {
                        const m = statusMeta(i.status);
                        return (
                          <div key={i.id} role="button" tabIndex={0} onClick={() => setViewingIdea(i.id)} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && setViewingIdea(i.id)} className="flex cursor-pointer flex-col gap-1.5 rounded-[28px] border border-ink/5 bg-white p-4 text-left shadow-card">
                            <span className="flex items-center justify-between gap-2">
                              <span className="truncate text-base font-semibold">{i.title}</span>
                              <span className="shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold" style={{ background: m.bg, color: m.fg }}>{m.label}</span>
                            </span>
                            {i.details && <span className="line-clamp-2 text-sm text-ink/70">{markdownToPlain(i.details)}</span>}
                            {(i.rating > 0 || i.tags.length > 0) && (
                              <span className="flex flex-wrap items-center gap-2 pt-0.5">
                                {i.rating > 0 && <Stars value={i.rating} size={14} />}
                                {i.tags.map((t) => <span key={t} className="text-xs font-semibold text-accent-strong">#{t}</span>)}
                              </span>
                            )}
                            {i.promotedTo && <span className="flex"><PromotedChip idea={i} onOpen={navigate} /></span>}
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="py-6 text-center text-sm text-ink/70">Nothing here</p>
                  )}
                </section>
              </>
            ) : (
              <section className="px-6 pt-2">
                {groups.length === 0 && <p className="py-6 text-center text-sm text-ink/70">Nothing matches</p>}
                {groups.map((g) => (
                  <div key={g.s} className="pt-4">
                    <span className="text-xs font-semibold uppercase tracking-[0.8px]" style={{ color: g.fg }}>{g.title} · {g.list.length}</span>
                    <div className="mt-2 rounded-[28px] border border-ink/5 bg-white px-4 shadow-card">
                      {g.list.map((d, i) => {
                        const c = chosenOption(d);
                        const leader = decisionLeader(d);
                        const bal = decisionBalance(d);
                        return (
                          <button key={d.id} onClick={() => setViewing(d.id)} className={`flex min-h-[72px] w-full items-center gap-3 py-3 text-left ${i > 0 ? 'border-t border-ink/10' : ''}`}>
                            <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl" style={{ background: g.bg, color: g.fg }}>
                              <Scale size={22} strokeWidth={2} />
                            </span>
                            <span className="flex min-w-0 flex-col gap-0.5">
                              <span className="truncate text-base font-semibold leading-5">{d.question}</span>
                              <span className="truncate text-sm leading-5 text-ink/70">
                                {c ? `→ ${c.name}${d.reviewOn && g.s === 'decided' ? ` · review ${relativeDay(d.reviewOn)}` : ''}` : `${d.options.length} options`}
                              </span>
                              {leader && !c && (
                                <span className="flex items-center gap-1 truncate text-xs font-semibold text-mod-ideas">
                                  <Star size={12} strokeWidth={2} fill="currentColor" className="shrink-0" /> Leading: {leader.name}
                                </span>
                              )}
                              {bal.pros + bal.cons > 0 && (
                                <span className="flex h-1.5 w-full max-w-[160px] overflow-hidden rounded-full bg-ink/10" role="img" aria-label={`${bal.pros} pros, ${bal.cons} cons`}>
                                  <span className="h-full bg-ok-text" style={{ width: `${(bal.pros / (bal.pros + bal.cons)) * 100}%` }} />
                                  <span className="h-full bg-danger" style={{ width: `${(bal.cons / (bal.pros + bal.cons)) * 100}%` }} />
                                </span>
                              )}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </section>
            )}
          </>
        )}
      </div>

      <button onClick={add} aria-label={view === 'ideas' ? 'New idea' : 'New decision'} className="absolute bottom-[calc(24px+env(safe-area-inset-bottom))] right-6 flex size-14 items-center justify-center rounded-full bg-ink text-white shadow-[0_12px_32px_rgba(17,17,19,0.3),inset_0_1px_0_rgba(255,255,255,0.25)]">
        <Plus size={26} strokeWidth={2} />
      </button>

      {viewIdea && <IdeaSheet idea={viewIdea} onClose={() => setViewingIdea(null)} onEdit={() => navigate(`/ideas/${viewIdea.id}/edit`)} navigate={navigate} />}
      {viewDecision && <DecisionSheet decision={viewDecision} onClose={() => setViewing(null)} onEdit={() => navigate(`/ideas/decisions/${viewDecision.id}/edit`)} />}
    </div>
  );
}
