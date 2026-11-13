import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CalendarDays,
  CalendarPlus,
  ChevronRight,
  CircleCheck,
  GalleryHorizontal,
  IdCard,
  Inbox,
  LayoutGrid,
  Lightbulb,
  Link2,
  PenLine,
  Receipt,
  Search,
  Target,
} from 'lucide-react';
import { toast } from '@/components/common/Feedback';
import type { LucideIcon } from 'lucide-react';
import { modules } from '@/app/moduleRegistry';
import { FloatingTabBar } from '../components/FloatingTabBar';
import { BackupLine } from '@/features/backup';
import { guessCategory, linksStore, normalizeUrl, titleFromUrl } from '@/features/links/data';
import { inboxStore, useInbox } from '@/features/inbox/data';
import { Avatar } from '@/features/settings/components/Avatar';
import { useProfile } from '@/features/settings/profileStore';
import { useHiddenApps } from '@/features/settings/settingsStore';
import { bucketOf, useTasks } from '@/features/tasks/data';
import { diffDays, occurrenceTitle, relativeDay, today as startOfToday, upcoming, useEvents } from '@/features/events/data';
import { daysToExpiry, expiryLabel, expiryState, useDocuments } from '@/features/documents/data';

const moduleStyle: Record<string, { bg: string; fg: string; sub: string }> = Object.fromEntries(
  Object.entries({
    vault: ['vault', 'Passwords & cards'],
    money: ['money', 'Track your finances'],
    tasks: ['tasks', 'Stay productive'],
    events: ['events', 'Plan & remember'],
    notes: ['notes', 'Quick thoughts'],
    links: ['links', 'Save useful links'],
    documents: ['docs', 'Files & essentials'],
    goals: ['goals', 'Track your targets'],
    ideas: ['ideas', 'Capture & build'],
  }).map(([id, [k, sub]]) => [id, { bg: `color-mix(in srgb, var(--color-mod-${k}) 15%, transparent)`, fg: `var(--color-mod-${k})`, sub }]),
);

type TodayItem = { key: string; title: string; source: string; icon: LucideIcon; bg: string; fg: string; path: string };

const quickAdd: { label: string; icon: LucideIcon; fg: string; path: string }[] = [
  { label: 'Note', icon: PenLine, fg: 'var(--color-mod-notes)', path: '/notes/new' },
  { label: 'Money', icon: Receipt, fg: 'var(--color-mod-money)', path: '/money' },
  { label: 'Task', icon: CircleCheck, fg: 'var(--color-mod-tasks)', path: '/tasks/new' },
  { label: 'Event', icon: CalendarPlus, fg: 'var(--color-mod-events)', path: '/events/new' },
  { label: 'Goal', icon: Target, fg: 'var(--color-mod-goals)', path: '/goals/new' },
  { label: 'Idea', icon: Lightbulb, fg: 'var(--color-mod-ideas)', path: '/ideas/new' },
  { label: 'Link', icon: Link2, fg: 'var(--color-mod-links)', path: '/links/new' },
];

const TODAY_LIMIT = 4;

const greeting = (d: Date) => {
  const h = d.getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
};


const ORDER_KEY = 'romos.appsOrder';
const HOLD_MS = 350;
const HOLD_SLOP = 8;

const loadOrder = (): string[] => {
  const ids = modules.map((m) => m.id);
  try {
    const saved: string[] = JSON.parse(localStorage.getItem(ORDER_KEY) ?? '[]');
    const kept = saved.filter((id) => ids.includes(id));
    return [...kept, ...ids.filter((id) => !kept.includes(id))];
  } catch {
    return ids;
  }
};

export default function HomePage() {
  const [order, setOrder] = useState<string[]>(loadOrder);
  const [drag, setDrag] = useState<{ id: string; x: number; y: number } | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const grab = useRef({ x: 0, y: 0 });
  const hold = useRef<{ timer: number; x: number; y: number } | null>(null);
  const dragRef = useRef(drag);
  dragRef.current = drag;
  const suppressClick = useRef(false);
  const hiddenApps = useHiddenApps();
  const ordered = useMemo(() => order.filter((id) => !hiddenApps.includes(id)).map((id) => modules.find((m) => m.id === id)!).filter(Boolean), [order, hiddenApps]);

  const [grid, setGrid] = useState(() => {
    try {
      return localStorage.getItem('romos.appsView') !== 'scroll';
    } catch {
      return true;
    }
  });
  const toggleGrid = () =>
    setGrid((g) => {
      try {
        localStorage.setItem('romos.appsView', g ? 'scroll' : 'grid');
      } catch {}
      return !g;
    });
  const navigate = useNavigate();
  const [inboxText, setInboxText] = useState('');
  const [now, setNow] = useState(() => new Date());
  const [showAllToday, setShowAllToday] = useState(false);
  const [canScroll, setCanScroll] = useState(false);
  const captureUrl = /^\S+$/.test(inboxText.trim()) ? normalizeUrl(inboxText) : undefined;
  const saveCaptureAsLink = () => {
    if (!captureUrl) return;
    linksStore.save({ url: captureUrl, title: titleFromUrl(captureUrl), description: '', tags: [], pinned: false, category: guessCategory(captureUrl) });
    setInboxText('');
    toast('Saved as link');
  };
  const inboxCount = useInbox().length;
  const tasks = useTasks();
  const events = useEvents();
  const docs = useDocuments();

  useEffect(() => {
    const refresh = () => setNow(new Date());
    const msToMidnight = () => {
      const n = new Date();
      return new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1).getTime() - n.getTime() + 500;
    };
    let timer = window.setTimeout(function fire() {
      refresh();
      timer = window.setTimeout(fire, msToMidnight());
    }, msToMidnight());
    const onVis = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  const day = useMemo(() => {
    const t0 = startOfToday();
    const tint = (k: string) => ({ bg: `color-mix(in srgb, var(--color-mod-${k}) 15%, transparent)`, fg: `var(--color-mod-${k})` });
    const items: TodayItem[] = [];
    const open = tasks.filter((t) => !t.done);
    const overdue = open.filter((t) => bucketOf(t) === 'overdue');
    const due = open.filter((t) => bucketOf(t) === 'today');
    [...overdue, ...due].forEach((t) =>
      items.push({ key: `t-${t.id}`, title: t.title, source: bucketOf(t) === 'overdue' ? 'Tasks · Overdue' : 'Tasks · Due today', icon: CircleCheck, ...tint('tasks'), path: `/tasks/${t.id}/edit` }),
    );
    upcoming(events, 2).forEach((o) =>
      items.push({ key: `e-${o.entry.id}-${o.date.getTime()}`, title: occurrenceTitle(o), source: `Events · ${relativeDay(o.date)}`, icon: CalendarDays, ...tint('events'), path: `/events/${o.entry.id}/edit` }),
    );
    docs
      .filter((d) => (expiryState(d) === 'expired' || expiryState(d) === 'soon') && (daysToExpiry(d) ?? 0) <= 30)
      .forEach((d) => items.push({ key: `d-${d.id}`, title: `${d.title}`, source: `Documents · ${expiryLabel(daysToExpiry(d)!)}`, icon: IdCard, ...tint('docs'), path: `/documents/${d.id}/edit` }));
    const doneToday = tasks.filter((t) => t.completions.some((c) => diffDays(new Date(c), t0) === 0) || (t.completedAt !== undefined && diffDays(new Date(t.completedAt), t0) === 0)).length;
    const total = doneToday + overdue.length + due.length;
    return { items, overdue: overdue.length, urgent: overdue.length + due.length, doneToday, total, week: upcoming(events, 7).length };
  }, [tasks, events, docs, now.toDateString()]);

  useLayoutEffect(() => {
    if (!drag) return;
    const el = itemRefs.current[drag.id];
    if (!el) return;
    el.style.transform = 'none';
    const r = el.getBoundingClientRect();
    el.style.transform = `translate(${drag.x - grab.current.x - r.left}px, ${drag.y - grab.current.y - r.top}px) scale(1.08)`;
  }, [drag, order]);

  useEffect(() => {
    const c = containerRef.current;
    if (!c || grid) return setCanScroll(false);
    const check = () => setCanScroll(c.scrollLeft + c.clientWidth < c.scrollWidth - 4);
    check();
    c.addEventListener('scroll', check, { passive: true });
    window.addEventListener('resize', check);
    return () => {
      c.removeEventListener('scroll', check);
      window.removeEventListener('resize', check);
    };
  }, [grid, ordered]);

  useEffect(() => {
    const c = containerRef.current;
    if (!c) return;
    const block = (e: TouchEvent) => {
      if (dragRef.current) e.preventDefault();
    };
    c.addEventListener('touchmove', block, { passive: false });
    return () => c.removeEventListener('touchmove', block);
  }, []);

  useEffect(() => {
    if (!drag) return;
    let raf = 0;
    const tick = () => {
      const c = containerRef.current;
      const d = dragRef.current;
      if (c && d && !grid) {
        const rect = c.getBoundingClientRect();
        if (d.x < rect.left + 40) c.scrollLeft -= 8;
        else if (d.x > rect.right - 40) c.scrollLeft += 8;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [!!drag, grid]);

  const cancelHold = () => {
    if (hold.current) clearTimeout(hold.current.timer);
    hold.current = null;
  };

  const onDown = (e: React.PointerEvent<HTMLButtonElement>, id: string) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const el = e.currentTarget;
    const { clientX: x, clientY: y, pointerId } = e;
    cancelHold();
    hold.current = {
      x,
      y,
      timer: window.setTimeout(() => {
        const r = el.getBoundingClientRect();
        grab.current = { x: x - r.left, y: y - r.top };
        try {
          el.setPointerCapture(pointerId);
        } catch {}
        navigator.vibrate?.(10);
        hold.current = null;
        setDrag({ id, x, y });
      }, HOLD_MS),
    };
  };

  const onMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const h = hold.current;
    if (h && Math.hypot(e.clientX - h.x, e.clientY - h.y) > HOLD_SLOP) cancelHold();
    const d = dragRef.current;
    if (!d) return;
    const { clientX: x, clientY: y } = e;
    const target = order.find((id) => {
      if (id === d.id) return false;
      const r = itemRefs.current[id]?.getBoundingClientRect();
      return !!r && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
    });
    if (target) {
      setOrder((o) => {
        const next = o.filter((id) => id !== d.id);
        next.splice(o.indexOf(target), 0, d.id);
        return next;
      });
    }
    setDrag({ id: d.id, x, y });
  };

  const onUp = () => {
    cancelHold();
    const d = dragRef.current;
    if (!d) return;
    suppressClick.current = true;
    setTimeout(() => (suppressClick.current = false), 0);
    const el = itemRefs.current[d.id];
    if (el) el.style.transform = '';
    setDrag(null);
    try {
      localStorage.setItem(ORDER_KEY, JSON.stringify(order));
    } catch {}
  };

  const profile = useProfile();
  const shownToday = showAllToday ? day.items : day.items.slice(0, TODAY_LIMIT);

  return (
    <div className="relative mx-auto h-dvh max-w-[430px] overflow-hidden bg-canvas text-ink">
      <div className="pointer-events-none absolute -right-20 -top-28 size-80 rounded-full bg-accent-soft opacity-80 blur-3xl" />
      <div className="pointer-events-none absolute -left-28 top-72 size-72 rounded-full bg-mod-notes/15 opacity-70 blur-3xl" />

      <div className="relative h-full overflow-y-auto pb-36 [scrollbar-width:none]">
        <header className="flex items-center justify-between px-6 pt-6">
          <div className="flex min-w-0 items-center gap-3">
            <button onClick={() => navigate('/settings')} aria-label="Open settings" className="shrink-0 rounded-full">
              <Avatar name={profile.name} photo={profile.photo} size={44} className="bg-accent-strong text-white shadow-accent" />
            </button>
            <div className="flex min-w-0 flex-col">
              <span className="truncate font-display text-[17px] font-semibold leading-6 tracking-[-0.3px]">
                {greeting(now)}, {profile.name}
              </span>
              <BackupLine />
            </div>
          </div>
        </header>

        <section className="px-6 pt-5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              inboxStore.add(inboxText);
              setInboxText('');
            }}
            className="flex items-center gap-2"
          >
            <label className="flex h-14 min-w-0 grow items-center gap-3 rounded-full border border-ink/10 bg-white px-5 shadow-sm">
              <Search size={22} strokeWidth={2} className="shrink-0 text-ink/70" />
              <input
                value={inboxText}
                onChange={(e) => setInboxText(e.target.value)}
                placeholder="Capture anything…"
                aria-label="Capture to inbox"
                enterKeyHint="send"
                className="min-w-0 grow bg-transparent text-base outline-none placeholder:text-ink/60"
              />
            </label>
            <button
              type="submit"
              aria-label="Save to inbox"
              disabled={!inboxText.trim()}
              className="flex size-14 shrink-0 items-center justify-center rounded-full border border-ink bg-ink text-white shadow-sm transition-opacity disabled:opacity-30"
            >
              <ArrowRight size={21} strokeWidth={2} />
            </button>
          </form>
          {captureUrl && (
            <button type="button" onClick={saveCaptureAsLink} className="mt-1 flex min-h-11 items-center gap-2 px-2 text-xs font-semibold text-mod-links">
              <Link2 size={16} strokeWidth={2} />
              Save as link
            </button>
          )}
          {inboxCount > 0 && (
            <button onClick={() => navigate('/inbox')} className="mt-1 flex min-h-11 items-center gap-2 px-2 text-xs font-semibold text-accent-strong">
              <Inbox size={16} strokeWidth={2} />
              {inboxCount} in inbox · sort now
            </button>
          )}
        </section>

        <section className="px-6 pt-6">
          <div className="flex min-h-11 items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-[0.8px] text-ink/70">Apps</span>
            <button
              aria-label={grid ? 'Show apps as a scrolling list' : 'Show apps as a grid'}
              onClick={toggleGrid}
              className="flex size-11 items-center justify-center rounded-full border border-ink/10 bg-white text-ink/70 shadow-sm"
            >
              {grid ? <GalleryHorizontal size={18} strokeWidth={2} /> : <LayoutGrid size={18} strokeWidth={2} />}
            </button>
          </div>

          <div
            ref={containerRef}
            className={grid ? 'mt-1 grid grid-cols-3 gap-2.5' : `-mx-6 mt-1 flex snap-x scroll-px-6 gap-2.5 overflow-x-auto px-6 pb-3 [scrollbar-width:none] ${canScroll ? '[mask-image:linear-gradient(to_right,black_calc(100%-40px),transparent)]' : ''}`}
          >
            {ordered.map((m) => {
              const s = moduleStyle[m.id];
              if (!s) return null;
              const dragging = drag?.id === m.id;
              return (
                <button
                  key={m.id}
                  ref={(el) => {
                    itemRefs.current[m.id] = el;
                  }}
                  onClick={() => {
                    if (!suppressClick.current) navigate(m.path);
                  }}
                  onPointerDown={(e) => onDown(e, m.id)}
                  onPointerMove={onMove}
                  onPointerUp={onUp}
                  onPointerCancel={onUp}
                  onContextMenu={(e) => e.preventDefault()}
                  className={`relative flex min-w-0 select-none flex-col items-start gap-2 rounded-xl border border-ink/5 bg-white p-2.5 text-left shadow-sm [-webkit-touch-callout:none] ${grid ? '' : 'w-[116px] shrink-0 snap-start'} ${dragging ? 'relative z-20 opacity-90 drop-shadow-xl' : drag ? 'transition-transform' : ''}`}
                >
                  <ChevronRight size={16} strokeWidth={2} className="absolute right-2 top-3 text-ink/70" />
                  <span className="flex size-9 items-center justify-center rounded-xl" style={{ background: s.bg, color: s.fg }}>
                    <m.icon size={20} strokeWidth={2} />
                  </span>
                  <span className="flex w-full min-w-0 flex-col gap-0.5">
                    <span className="truncate text-sm font-semibold">{m.title}</span>
                    <span className="truncate text-xs text-ink/70">{s.sub}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        <section id="today" className="px-6 pt-6">
          <div className="flex min-h-11 items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-[0.8px] text-ink/70">Today</span>
            <button onClick={() => navigate('/tasks')} className="flex min-h-11 items-center text-xs font-semibold text-accent-strong">
              See all
            </button>
          </div>
          {day.items.length === 0 ? (
            <div className="flex flex-col items-center gap-3 px-6 py-8 text-center">
              <span className="flex size-16 items-center justify-center rounded-full bg-ok/10 ring-8 ring-ok/5">
                <span className="flex size-12 items-center justify-center rounded-full bg-ok/20 text-ok-text">
                  <CircleCheck size={26} strokeWidth={2} />
                </span>
              </span>
              <span className="flex flex-col gap-1">
                <span className="text-base font-semibold">You're all caught up!</span>
                <span className="text-xs text-ink/70">Nothing pending for today.</span>
              </span>
            </div>
          ) : (
            <div className="rounded-xl border border-ink/5 bg-white px-4 shadow-card">
              {shownToday.map((t, i) => (
                <button
                  key={t.key}
                  onClick={() => navigate(t.path)}
                  className={`flex min-h-[68px] w-full items-center gap-3 text-left ${i > 0 ? 'border-t border-ink/10' : ''}`}
                >
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl" style={{ background: t.bg, color: t.fg }}>
                    <t.icon size={22} strokeWidth={2} />
                  </span>
                  <span className="flex min-w-0 grow flex-col gap-0.5">
                    <span className="truncate text-sm font-semibold">{t.title}</span>
                    <span className="truncate text-xs text-ink/70">{t.source}</span>
                  </span>
                  <ChevronRight size={20} className="shrink-0 text-ink/70" />
                </button>
              ))}
              {day.items.length > TODAY_LIMIT && (
                <button onClick={() => setShowAllToday((v) => !v)} className="flex min-h-11 w-full items-center justify-center border-t border-ink/10 text-xs font-semibold text-accent-strong">
                  {showAllToday ? 'Show less' : `+${day.items.length - TODAY_LIMIT} more`}
                </button>
              )}
            </div>
          )}
        </section>

        <section className="px-6 pt-6">
          <div className="flex flex-wrap gap-2">
            {quickAdd.map((q) => (
              <button
                key={q.label}
                onClick={() => navigate(q.path)}
                className="flex h-11 items-center gap-2 rounded-full border border-ink/10 bg-white px-4 text-sm font-semibold"
              >
                <span className="size-2 rounded-full" style={{ background: q.fg }} />
                {q.label}
              </button>
            ))}
          </div>
        </section>
      </div>

      <FloatingTabBar />
    </div>
  );
}
