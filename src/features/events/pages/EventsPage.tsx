import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarDays, ChevronLeft, Plus, Search } from 'lucide-react';
import { AgendaList } from '../components/AgendaList';
import { EventSheet } from '../components/EventSheet';
import EventsInsights from '../components/EventsInsights';
import { MonthGrid } from '../components/MonthGrid';
import { KIND_ORDER, KINDS, calView, expand, formatDate, fromISODate, relativeDay, searchEntries, startOfMonth, toISODate, today, upcoming, useEvents } from '../data';
import type { EntryKind } from '../types';

type View = 'month' | 'upcoming';

export default function EventsPage() {
  const navigate = useNavigate();
  const entries = useEvents();
  const [view, setView] = useState<View>(calView.view);
  const [month, setMonth] = useState(calView.month ?? startOfMonth(today()));
  const [selected, setSelected] = useState(calView.selected ?? today());
  const [kind, setKind] = useState<'all' | EntryKind>(calView.kind);
  const [q, setQ] = useState('');
  const [viewing, setViewing] = useState<{ id: string; date: Date } | null>(null);
  const [horizon, setHorizon] = useState(60);
  const open = (id: string, date: Date) => setViewing({ id, date });

  useEffect(() => {
    calView.view = view;
    calView.month = month;
    calView.selected = selected;
    calView.kind = kind;
  }, [view, month, selected, kind]);

  const changeMonth = (d: Date) => {
    const m = startOfMonth(d);
    const t = today();
    setMonth(m);
    setSelected(m.getFullYear() === t.getFullYear() && m.getMonth() === t.getMonth() ? t : m);
  };

  const filtered = useMemo(() => (kind === 'all' ? entries : entries.filter((e) => e.kind === kind)), [entries, kind]);
  const dayItems = useMemo(() => expand(filtered, selected, selected), [filtered, selected]);
  const next = useMemo(() => upcoming(filtered, horizon), [filtered, horizon]);
  const searchHits = q.trim() ? searchEntries(filtered, q) : [];
  const viewEntry = viewing ? entries.find((e) => e.id === viewing.id) : undefined;
  const addUrl = (date: Date) => `/events/new?date=${toISODate(date)}${kind === 'all' ? '' : `&kind=${kind}`}`;

  const chip = (on: boolean) => `flex h-11 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors ${on ? 'bg-ink text-white' : 'border border-ink/10 bg-white text-ink'}`;
  const tab = (on: boolean) => `h-11 grow rounded-full text-sm font-semibold transition-colors ${on ? 'bg-ink text-white' : 'text-ink/70'}`;

  return (
    <div className="relative mx-auto h-dvh max-w-[430px] overflow-hidden bg-canvas text-ink">
      <div className="pointer-events-none absolute -right-20 -top-28 size-80 rounded-full bg-mod-events/15 opacity-80 blur-3xl" />
      <div className="pointer-events-none absolute -left-28 top-64 size-72 rounded-full bg-mod-events/15 opacity-80 blur-3xl" />

      <div className="relative h-full overflow-y-auto pb-28 [scrollbar-width:none]">
        <header className="grid grid-cols-[44px_1fr_44px] items-center gap-4 px-6 pt-6">
          <button onClick={() => navigate('/')} aria-label="Back to Home" className="flex size-11 shrink-0 items-center justify-center rounded-full border border-ink/10 bg-white shadow-sm">
            <ChevronLeft size={22} strokeWidth={2} />
          </button>
          <div className="flex flex-col items-center text-center">
            <h1 className="font-display text-title font-semibold tracking-[-0.8px]">Calendar</h1>
            <p className="text-sm text-ink/70">{entries.length} {entries.length === 1 ? 'entry' : 'entries'}</p>
          </div>
          <span aria-hidden="true" />
        </header>

        {entries.length === 0 ? (
          <div className="flex flex-col items-center px-10 pt-24 text-center">
            <span className="flex size-16 items-center justify-center rounded-[28px] bg-white shadow-card">
              <CalendarDays size={30} strokeWidth={2} />
            </span>
            <h2 className="pt-4 font-display text-xl font-semibold">Your calendar is empty</h2>
            <p className="pt-2 text-sm text-ink/70">Add events, birthdays, reminders and important dates.</p>
            <button onClick={() => navigate(addUrl(selected))} className="mt-6 h-12 rounded-full bg-ink px-6 text-sm font-semibold text-white">Add the first one</button>
          </div>
        ) : (
          <>
            <EventsInsights />

            <section className="px-6 pt-4">
              <label className="flex h-12 items-center gap-3 rounded-full border border-ink/10 bg-white px-4 shadow-sm">
                <Search size={20} strokeWidth={2} className="shrink-0 text-ink/70" />
                <input type="search" enterKeyHint="search" autoCapitalize="none" autoCorrect="off" autoComplete="off" spellCheck={false} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search events and birthdays" aria-label="Search events" className="min-w-0 grow bg-transparent text-sm outline-none placeholder:text-ink/60 [&::-webkit-search-cancel-button]:appearance-none [&::-webkit-search-decoration]:appearance-none" />
              </label>
            </section>

            <section className="px-6 pt-4">
              <div className="flex rounded-full border border-ink/10 bg-white p-1">
                <button onClick={() => setView('month')} className={tab(view === 'month')}>Month</button>
                <button onClick={() => setView('upcoming')} className={tab(view === 'upcoming')}>Upcoming</button>
              </div>
            </section>

            <section className="px-6 pt-3">
              <div className="flex gap-2 overflow-x-auto py-1 [scrollbar-width:none] [mask-image:linear-gradient(to_right,black_calc(100%-24px),transparent)]">
                <button onClick={() => setKind('all')} aria-pressed={kind === 'all'} className={chip(kind === 'all')}>All</button>
                {KIND_ORDER.map((k) => {
                  const m = KINDS[k];
                  const on = kind === k;
                  return (
                    <button key={k} onClick={() => setKind(k)} aria-pressed={on} className="flex h-11 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors" style={on ? { background: m.fg, color: '#FFFFFF' } : { background: m.bg, color: m.fg }}>
                      <m.icon size={16} strokeWidth={2} />
                      {m.plural}
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="px-6 pt-3">
              {q.trim() ? (
                <>
                  <p className="text-xs font-semibold text-ink/70" aria-live="polite">{searchHits.length} {searchHits.length === 1 ? 'result' : 'results'}{kind === 'all' ? '' : ` in ${KINDS[kind].plural.toLowerCase()}`}</p>
                  {searchHits.length ? (
                    <AgendaList items={searchHits.map((e) => ({ entry: e, date: upcoming([e], 400)[0]?.date ?? fromISODate(e.date) })).sort((a, b) => a.date.getTime() - b.date.getTime())} onOpen={open} />
                  ) : (
                    <p className="py-6 text-center text-sm text-ink/70">Nothing matches “{q}”</p>
                  )}
                </>
              ) : view === 'month' ? (
                <>
                  <MonthGrid month={month} onMonth={changeMonth} selected={selected} onSelect={(d) => { setSelected(d); if (d.getMonth() !== month.getMonth()) setMonth(startOfMonth(d)); }} entries={filtered} />
                  <div className="pt-5">
                    <span className="flex items-center justify-between text-xs font-semibold uppercase tracking-[0.8px] text-ink/70">
                      <span>{relativeDay(selected)}</span>
                      <span className="normal-case tracking-normal">{formatDate(selected, { weekday: true })}</span>
                    </span>
                    {dayItems.length ? <AgendaList flat items={dayItems} onOpen={open} /> : <p className="py-6 text-center text-sm text-ink/70">Nothing on this day</p>}
                  </div>
                  <button onClick={() => navigate(addUrl(selected))} className="mt-2 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-white text-sm font-semibold shadow-[inset_0_0_0_1px_rgba(17,17,19,0.1)]">
                    <Plus size={18} strokeWidth={2} /> Add on {formatDate(selected)}
                  </button>
                </>
              ) : (
                <>
                  {next.length ? <AgendaList items={next} onOpen={open} /> : <p className="py-6 text-center text-sm text-ink/70">Nothing in the next {horizon} days</p>}
                  <button onClick={() => setHorizon(horizon + 60)} className="mt-4 flex h-12 w-full items-center justify-center rounded-full bg-white text-sm font-semibold shadow-[inset_0_0_0_1px_rgba(17,17,19,0.1)]">Load more</button>
                  <p className="pt-2 text-center text-xs text-ink/70">Showing the next {horizon} days</p>
                </>
              )}
            </section>
          </>
        )}
      </div>

      <button onClick={() => navigate(addUrl(view === 'month' ? selected : today()))} aria-label="New entry" className="absolute bottom-[calc(24px+env(safe-area-inset-bottom))] right-6 flex size-14 items-center justify-center rounded-full bg-ink text-white shadow-[0_12px_32px_rgba(17,17,19,0.3),inset_0_1px_0_rgba(255,255,255,0.25)]">
        <Plus size={26} strokeWidth={2} />
      </button>

      {viewEntry && <EventSheet entry={viewEntry} date={viewing?.date} onClose={() => setViewing(null)} onEdit={() => navigate(`/events/${viewEntry.id}/edit`)} />}
    </div>
  );
}
