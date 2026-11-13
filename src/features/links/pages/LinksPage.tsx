import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowDownAZ, ChevronLeft, Clock, Copy, ExternalLink, Link2, MoreHorizontal, Pin, PinOff, Plus, Search, Trash2 } from 'lucide-react';
import { confirmSheet, toast, toastUndo } from '@/components/common/Feedback';
import { SwipeRow } from '@/components/common/SwipeRow';
import { Sheet } from '@/features/documents/components/DocumentSheet';
import { LinkIcon, LinkSheet } from '../components/LinkSheet';
import { LINK_CATEGORIES, categoryOf, copyText, domainOf, linkTags, linksStore, openLink, savedAgo, searchLinks, useLinks } from '../data';
import type { SavedLink } from '../types';

export default function LinksPage() {
  const navigate = useNavigate();
  const links = useLinks();
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('all');
  const [tag, setTag] = useState('all');
  const [viewing, setViewing] = useState<string | null>(null);
  const [menuId, setMenuId] = useState<string | null>(null);
  const [sort, setSort] = useState<'recent' | 'az'>('recent');
  const tags = linkTags(links);

  const matched = useMemo(
    () => searchLinks(links, q).filter((l) => tag === 'all' || l.tags.includes(tag)).sort((a, b) => (sort === 'az' ? a.title.localeCompare(b.title) : b.createdAt - a.createdAt)),
    [links, q, tag, sort],
  );
  const pinned = matched.filter((l) => l.pinned);
  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const l of matched) c[categoryOf(l)] = (c[categoryOf(l)] ?? 0) + 1;
    return c;
  }, [matched]);
  const groups = LINK_CATEGORIES.filter((c) => counts[c.id] && (category === 'all' || category === c.id)).map((c) => ({ ...c, items: matched.filter((l) => categoryOf(l) === c.id && !l.pinned) })).filter((g) => g.items.length > 0);
  const viewLink = links.find((l) => l.id === viewing);
  const menuLink = links.find((l) => l.id === menuId);
  const pinnedShown = category === 'all' ? pinned : pinned.filter((l) => categoryOf(l) === category);

  const removeLink = async (l: SavedLink) => {
    const ok = await confirmSheet({ title: 'Delete this link?', message: l.title, confirmLabel: 'Delete', danger: true });
    if (!ok) return;
    linksStore.remove(l.id);
    toastUndo('Link deleted', () => linksStore.restore(l));
  };

  const row = (l: SavedLink, i: number) => {
    const sub = [l.siteName || domainOf(l.url), savedAgo(l.createdAt), l.author, ...l.tags.map((t) => `#${t}`)].filter(Boolean).join(' · ');
    return (
      <SwipeRow
        key={l.id}
        leading={{ label: l.pinned ? 'Unpin' : 'Pin', icon: l.pinned ? <PinOff size={20} strokeWidth={2} /> : <Pin size={20} strokeWidth={2} />, className: 'bg-warn-text text-white', fullSwipe: true, onAction: () => { linksStore.togglePin(l.id); toastUndo(l.pinned ? 'Unpinned' : 'Pinned', () => linksStore.togglePin(l.id)); } }}
        trailing={{ label: 'Delete', icon: <Trash2 size={20} strokeWidth={2} />, className: 'bg-danger text-white', onAction: () => { linksStore.remove(l.id); toastUndo('Link deleted', () => linksStore.restore(l)); } }}
      >
      <div className={`flex min-h-[72px] items-center gap-3 py-3 ${i > 0 ? 'border-t border-ink/10' : ''}`}>
        <button onClick={() => setViewing(l.id)} className="flex min-w-0 grow items-center gap-3 text-left">
          <LinkIcon link={l} />
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className="flex items-center gap-1.5">
              <span className="truncate text-base font-semibold leading-5">{l.title}</span>
              {l.pinned && <Pin size={13} strokeWidth={2} fill="currentColor" className="shrink-0 text-warn-text" />}
            </span>
            <span className="truncate text-sm leading-5 text-ink/70">{sub}</span>
          </span>
        </button>
        <button onClick={() => setMenuId(l.id)} aria-label={`More actions for ${l.title}`} className="flex size-11 shrink-0 items-center justify-center rounded-full border border-ink/10 bg-white text-ink">
          <MoreHorizontal size={19} strokeWidth={2} />
        </button>
        <button onClick={() => openLink(l.url)} aria-label={`Open ${l.title}`} className="flex size-11 shrink-0 items-center justify-center rounded-full bg-ink text-white">
          <ExternalLink size={19} strokeWidth={2} />
        </button>
      </div>
      </SwipeRow>
    );
  };

  const chip = (on: boolean, colored?: boolean) =>
    `flex h-11 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors ${colored ? '' : on ? 'bg-ink text-white' : 'border border-ink/10 bg-white text-ink'}`;

  return (
    <div className="relative mx-auto h-dvh max-w-[430px] overflow-hidden bg-canvas text-ink">
      <div className="pointer-events-none absolute -right-20 -top-28 size-80 rounded-full bg-ok/15 opacity-80 blur-3xl" />
      <div className="pointer-events-none absolute -left-28 top-64 size-72 rounded-full bg-mod-links/15 opacity-70 blur-3xl" />

      <div className="relative h-full overflow-y-auto pb-28 [scrollbar-width:none]">
        <header className="grid grid-cols-[44px_1fr_44px] items-center gap-4 px-6 pt-6">
          <button onClick={() => navigate('/')} aria-label="Back to Home" className="flex size-11 shrink-0 items-center justify-center rounded-full border border-ink/10 bg-white shadow-sm">
            <ChevronLeft size={22} strokeWidth={2} />
          </button>
          <div className="flex flex-col items-center text-center">
            <h1 className="font-display text-title font-semibold tracking-[-0.8px]">Links</h1>
            <p className="text-sm text-ink/70">{links.length} saved {links.length === 1 ? 'link' : 'links'}</p>
          </div>
          <span aria-hidden="true" />
        </header>

        {links.length === 0 ? (
          <div className="flex flex-col items-center px-10 pt-24 text-center">
            <span className="flex size-16 items-center justify-center rounded-xl bg-white shadow-card">
              <Link2 size={30} strokeWidth={2} />
            </span>
            <h2 className="pt-4 font-display text-xl font-semibold">Save useful links</h2>
            <p className="pt-2 text-sm text-ink/70">Add any link here. Categories are filled in for you.</p>
            <button onClick={() => navigate('/links/new')} className="mt-6 h-12 rounded-full bg-ink px-6 text-sm font-semibold text-white">Save a link</button>
          </div>
        ) : (
          <>
            <section className="px-6 pt-6">
              <label className="flex h-12 items-center gap-3 rounded-full border border-ink/10 bg-white px-4 shadow-sm">
                <Search size={20} strokeWidth={2} className="shrink-0 text-ink/70" />
                <input type="search" enterKeyHint="search" autoCapitalize="none" autoCorrect="off" autoComplete="off" spellCheck={false} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search links, sites, tags" aria-label="Search links" className="min-w-0 grow bg-transparent text-sm outline-none placeholder:text-ink/60 [&::-webkit-search-cancel-button]:appearance-none [&::-webkit-search-decoration]:appearance-none" />
              </label>
            </section>

            <section className="px-6 pt-4">
              <div className="flex gap-2 overflow-x-auto py-1 [scrollbar-width:none] [mask-image:linear-gradient(to_right,black_calc(100%-24px),transparent)]">
                <button onClick={() => setCategory('all')} aria-pressed={category === 'all'} className={chip(category === 'all')}>
                  All <span className={`text-xs ${category === 'all' ? 'text-white/70' : 'text-ink/70'}`}>{matched.length}</span>
                </button>
                {LINK_CATEGORIES.filter((c) => counts[c.id] || category === c.id).map((c) => {
                  const on = category === c.id;
                  return (
                    <button key={c.id} onClick={() => setCategory(c.id)} aria-pressed={on} className={chip(on, true)} style={on ? { background: c.fg, color: 'var(--color-surface)' } : { background: c.bg, color: c.fg }}>
                      <c.icon size={16} strokeWidth={2} />
                      {c.label}
                      <span className="text-xs opacity-70">{counts[c.id] ?? 0}</span>
                    </button>
                  );
                })}
              </div>
              {tags.length > 0 && (
                <div className="flex gap-2 overflow-x-auto py-1 [scrollbar-width:none] [mask-image:linear-gradient(to_right,black_calc(100%-24px),transparent)]">
                  <button onClick={() => setTag('all')} aria-pressed={tag === 'all'} className={`h-11 shrink-0 rounded-full px-3 text-xs font-semibold ${tag === 'all' ? 'bg-ink text-white' : 'border border-ink/10 bg-white text-ink/70'}`}>Any tag</button>
                  {tags.map((t) => (
                    <button key={t} onClick={() => setTag(t)} aria-pressed={tag === t} className={`h-11 shrink-0 rounded-full px-3 text-xs font-semibold ${tag === t ? 'bg-ink text-white' : 'border border-ink/10 bg-white text-ink/70'}`}>#{t}</button>
                  ))}
                </div>
              )}
            </section>

            <section className="flex items-center justify-between px-6 pt-1">
              <span className="text-xs text-ink/70">{matched.length} {matched.length === 1 ? 'result' : 'results'}</span>
              <button onClick={() => setSort(sort === 'recent' ? 'az' : 'recent')} aria-label={`Sort: ${sort === 'recent' ? 'Recent' : 'A to Z'}. Tap to change`} className="flex h-11 items-center gap-1.5 rounded-full border border-ink/10 bg-white px-4 text-xs font-semibold">
                {sort === 'recent' ? <Clock size={15} strokeWidth={2} /> : <ArrowDownAZ size={15} strokeWidth={2} />}
                {sort === 'recent' ? 'Recent' : 'A–Z'}
              </button>
            </section>

            <section className="px-6 pt-2">
              {pinnedShown.length > 0 && (
                <div className="pt-4">
                  <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.8px] text-warn-text">
                    <Pin size={14} strokeWidth={2} fill="currentColor" />
                    Pinned · {pinnedShown.length}
                  </span>
                  <div className="mt-2 rounded-xl border border-ink/5 bg-white px-4 shadow-card">{pinnedShown.map(row)}</div>
                </div>
              )}
              {groups.length === 0 && pinnedShown.length === 0 && (
                <div className="flex flex-col items-center gap-3 py-6">
                  <p className="text-center text-sm text-ink/70">Nothing matches</p>
                  <button onClick={() => { setQ(''); setCategory('all'); setTag('all'); }} className="h-11 rounded-full border border-ink/10 bg-white px-5 text-sm font-semibold">Clear filters</button>
                </div>
              )}
              {groups.map((g) => (
                <div key={g.id} className="pt-4">
                  <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.8px]" style={{ color: g.fg }}>
                    <g.icon size={14} strokeWidth={2} />
                    {g.label} · {g.items.length}
                  </span>
                  <div className="mt-2 rounded-xl border border-ink/5 bg-white px-4 shadow-card">{g.items.map(row)}</div>
                </div>
              ))}
            </section>
          </>
        )}
      </div>

      <button onClick={() => navigate('/links/new')} aria-label="Save a link" className="absolute bottom-[calc(24px+env(safe-area-inset-bottom))] right-6 z-10 flex size-14 items-center justify-center rounded-full bg-ink text-white shadow-card">
        <Plus size={26} strokeWidth={2} />
      </button>

      {viewLink && <LinkSheet link={viewLink} onClose={() => setViewing(null)} onEdit={() => navigate(`/links/${viewLink.id}/edit`)} onTag={(t) => { setTag(t); setViewing(null); }} />}
      {menuLink && (
        <Sheet title={menuLink.title} label="Actions" onClose={() => setMenuId(null)}>
          <div className="flex flex-col gap-2">
            <button
              onClick={async () => {
                setMenuId(null);
                toast((await copyText(menuLink.url)) ? 'Link copied' : "Couldn't copy");
              }}
              className="flex h-12 items-center gap-3 rounded-lg bg-canvas px-4 text-sm font-semibold"
            >
              <Copy size={18} strokeWidth={2} /> Copy link
            </button>
            <button
              onClick={() => {
                const was = menuLink.pinned;
                linksStore.togglePin(menuLink.id);
                setMenuId(null);
                toastUndo(was ? 'Unpinned' : 'Pinned', () => linksStore.togglePin(menuLink.id));
              }}
              className="flex h-12 items-center gap-3 rounded-lg bg-canvas px-4 text-sm font-semibold"
            >
              {menuLink.pinned ? <PinOff size={18} strokeWidth={2} /> : <Pin size={18} strokeWidth={2} />} {menuLink.pinned ? 'Unpin' : 'Pin to top'}
            </button>
            <button
              onClick={() => {
                const l = menuLink;
                setMenuId(null);
                void removeLink(l);
              }}
              className="flex h-12 items-center gap-3 rounded-lg bg-danger/15 px-4 text-sm font-semibold text-danger"
            >
              <Trash2 size={18} strokeWidth={2} /> Delete
            </button>
          </div>
        </Sheet>
      )}
    </div>
  );
}
