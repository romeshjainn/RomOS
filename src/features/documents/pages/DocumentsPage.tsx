import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowUpDown, ChevronLeft, Clock, FolderOpen, Paperclip, Plus, Search, Star, Trash2 } from 'lucide-react';
import { toastUndo } from '@/components/common/Feedback';
import { SwipeRow } from '@/components/common/SwipeRow';
import { usePersistReady } from '@/services/persist';
import DocumentsInsights from '../components/DocumentsInsights';
import { DocumentSheet, ExpiryBadge } from '../components/DocumentSheet';
import { DOC_KINDS, DOC_KIND_ORDER, daysToExpiry, expiryState, maskNumber, documentsStore, migrateLegacyFiles, searchDocs, useDocuments } from '../data';
import type { DocItem, DocKind } from '../types';

type Sort = 'name' | 'expiry' | 'recent';
const SORTS: { id: Sort; label: string }[] = [
  { id: 'name', label: 'Name' },
  { id: 'expiry', label: 'Expiry soonest' },
  { id: 'recent', label: 'Recently added' },
];
const GHOSTS: DocKind[] = ['aadhaar', 'pan', 'passport'];

type Filter = 'all' | 'fav' | 'expired' | 'expiring';
const FILTERS: { id: Exclude<Filter, 'all'>; label: string; icon: typeof Star; bg: string; fg: string; test: (d: DocItem) => boolean }[] = [
  { id: 'fav', label: 'Favorites', icon: Star, bg: 'color-mix(in srgb, var(--color-warn) 20%, transparent)', fg: 'var(--color-warn-text)', test: (d) => !!d.favorite },
  { id: 'expired', label: 'Expired', icon: AlertCircle, bg: 'color-mix(in srgb, var(--color-danger) 15%, transparent)', fg: 'var(--color-danger)', test: (d) => expiryState(d) === 'expired' },
  { id: 'expiring', label: 'Expiring', icon: Clock, bg: 'color-mix(in srgb, var(--color-mod-notes) 15%, transparent)', fg: 'var(--color-mod-notes)', test: (d) => expiryState(d) === 'soon' },
];

export default function DocumentsPage() {
  const navigate = useNavigate();
  const docs = useDocuments();
  const [q, setQ] = useState('');
  const [kind, setKind] = useState<Filter>('all');
  const [kindFilter, setKindFilter] = useState<DocKind | 'all'>('all');
  const [sort, setSort] = useState<Sort>('name');
  const [viewing, setViewing] = useState<string | null>(null);
  const ready = usePersistReady();
  const tried = useRef(new Set<string>());

  useEffect(() => {
    if (!ready) return;
    const pending = docs.filter((d) => d.files.some((f) => f.data) && !tried.current.has(d.id));
    if (!pending.length) return;
    pending.forEach((d) => tried.current.add(d.id));
    void (async () => {
      for (const d of pending) await migrateLegacyFiles(d.id);
    })();
  }, [ready, docs]);

  const kindsPresent = useMemo(() => DOC_KIND_ORDER.filter((k) => docs.some((d) => d.kind === k)), [docs]);
  const activeKind = kindFilter !== 'all' && kindsPresent.includes(kindFilter) ? kindFilter : 'all';
  const showAttention = kind === 'all' && activeKind === 'all' && !q;
  const attention = useMemo(
    () => docs.filter((d) => ['expired', 'soon'].includes(expiryState(d))).sort((a, b) => (daysToExpiry(a) ?? 0) - (daysToExpiry(b) ?? 0)),
    [docs],
  );

  const shown = useMemo(() => {
    const hidden = showAttention ? new Set(attention.map((d) => d.id)) : new Set<string>();
    const order = new Map(docs.map((d, i) => [d.id, i]));
    const list = searchDocs(docs, q).filter((d) => !hidden.has(d.id) && (kind === 'all' || FILTERS.find((f) => f.id === kind)!.test(d)) && (activeKind === 'all' || d.kind === activeKind));
    if (sort === 'recent') return list.sort((a, b) => order.get(a.id)! - order.get(b.id)!);
    if (sort === 'expiry') return list.sort((a, b) => (a.renewedOn ? 1 : 0) - (b.renewedOn ? 1 : 0) || (daysToExpiry(a) ?? Infinity) - (daysToExpiry(b) ?? Infinity) || a.title.localeCompare(b.title));
    return list.sort((a, b) => Number(!!b.favorite) - Number(!!a.favorite) || a.title.localeCompare(b.title));
  }, [docs, q, kind, activeKind, sort, showAttention, attention]);
  const viewDoc = docs.find((d) => d.id === viewing);

  const row = (d: DocItem, i: number) => {
    const m = DOC_KINDS[d.kind];
    const sub = [d.number && maskNumber(d.number), d.files.length && `${d.files.length} file${d.files.length > 1 ? 's' : ''}`].filter(Boolean).join(' · ') || m.label;
    return (
      <SwipeRow
        key={d.id}
        leading={{ label: d.favorite ? 'Unstar' : 'Star', icon: <Star size={20} strokeWidth={2} fill={d.favorite ? 'none' : 'currentColor'} />, className: 'bg-warn-text text-white', fullSwipe: true, onAction: () => documentsStore.toggleFavorite(d.id) }}
        trailing={{ label: 'Delete', icon: <Trash2 size={20} strokeWidth={2} />, className: 'bg-danger text-white', onAction: () => { const undo = documentsStore.removeDeferred(d.id); toastUndo(`Deleted ${d.title}`, undo); } }}
      >
      <button onClick={() => setViewing(d.id)} className={`flex min-h-[72px] w-full items-center gap-3 py-3 text-left ${i > 0 ? 'border-t border-ink/10' : ''}`}>
        <span className="flex size-11 shrink-0 items-center justify-center rounded-lg" style={{ background: m.bg, color: m.fg }}>
          <m.icon size={22} strokeWidth={2} />
        </span>
        <span className="flex min-w-0 grow flex-col gap-0.5">
          <span className="flex items-center gap-1.5"><span className="truncate text-base font-semibold leading-5">{d.title}</span>{d.favorite && <Star size={14} strokeWidth={2} fill="currentColor" className="shrink-0 text-warn-text" />}</span>
          <span className="truncate text-sm leading-5 text-ink/70">{sub}</span>
        </span>
        {d.files.length > 0 && <Paperclip size={14} strokeWidth={2} className="shrink-0 text-ink/70" />}
        <ExpiryBadge doc={d} />
      </button>
      </SwipeRow>
    );
  };

  return (
    <div className="relative mx-auto h-dvh max-w-[430px] overflow-hidden bg-canvas text-ink">
      <div className="pointer-events-none absolute -right-20 -top-28 size-80 rounded-full bg-mod-docs/15 opacity-80 blur-3xl" />
      <div className="pointer-events-none absolute -left-28 top-64 size-72 rounded-full bg-warn/20 opacity-70 blur-3xl" />

      <div className="relative h-full overflow-y-auto pb-28 [scrollbar-width:none]">
        <header className="grid grid-cols-[44px_1fr_44px] items-center gap-4 px-6 pt-6">
          <button onClick={() => navigate('/')} aria-label="Back to Home" className="flex size-11 shrink-0 items-center justify-center rounded-full border border-ink/10 bg-white shadow-sm">
            <ChevronLeft size={22} strokeWidth={2} />
          </button>
          <div className="flex flex-col items-center text-center">
            <h1 className="font-display text-title font-semibold tracking-[-0.8px]">Documents</h1>
            <p className="text-sm text-ink/70">{docs.length} {docs.length === 1 ? 'document' : 'documents'}</p>
          </div>
          <span aria-hidden="true" />
        </header>

        {docs.length === 0 ? (
          <div className="flex flex-col items-center px-6 pt-24 text-center">
            <span className="flex size-16 items-center justify-center rounded-xl bg-white shadow-card">
              <FolderOpen size={30} strokeWidth={2} />
            </span>
            <h2 className="pt-4 font-display text-xl font-semibold">Your document wallet</h2>
            <p className="pt-2 text-sm text-ink/70">Keep Aadhaar, PAN, licence, passport, insurance and certificates — numbers and photos — and get reminded before anything expires.</p>
            <div className="mt-6 grid w-full grid-cols-3 gap-3">
              {GHOSTS.map((k) => {
                const m = DOC_KINDS[k];
                return (
                  <button key={k} onClick={() => navigate(`/documents/new?kind=${k}`)} aria-label={`Add ${m.label}`} className="flex min-h-[104px] flex-col items-center justify-center gap-2 rounded-xl border-[1.5px] border-dashed border-ink/25 bg-white/50 p-2 text-xs font-semibold text-ink/70">
                    <span className="flex size-11 items-center justify-center rounded-lg opacity-70" style={{ background: m.bg, color: m.fg }}>
                      <m.icon size={22} strokeWidth={2} />
                    </span>
                    {m.label}
                  </button>
                );
              })}
            </div>
            <button onClick={() => navigate('/documents/new')} className="mt-6 h-12 rounded-full bg-ink px-6 text-sm font-semibold text-white">Add a document</button>
          </div>
        ) : (
          <>
            <DocumentsInsights />

            <section className="px-6 pt-4">
              <label className="flex h-12 items-center gap-3 rounded-full border border-ink/10 bg-white px-4 shadow-sm">
                <Search size={20} strokeWidth={2} className="shrink-0 text-ink/70" />
                <input type="search" enterKeyHint="search" autoCapitalize="none" autoCorrect="off" autoComplete="off" spellCheck={false} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search documents, numbers" aria-label="Search documents" className="min-w-0 grow bg-transparent text-sm outline-none placeholder:text-ink/60 [&::-webkit-search-cancel-button]:appearance-none [&::-webkit-search-decoration]:appearance-none" />
              </label>
            </section>

            <section className="px-6 pt-4">
              <div className="flex gap-2 overflow-x-auto py-1 [scrollbar-width:none] [mask-image:linear-gradient(to_right,black_calc(100%-24px),transparent)]">
                <button onClick={() => setKind('all')} aria-pressed={kind === 'all'} className={`flex h-11 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors ${kind === 'all' ? 'bg-ink text-white' : 'border border-ink/10 bg-white text-ink'}`}>
                  All <span className={`text-xs ${kind === 'all' ? 'text-white/70' : 'text-ink/70'}`}>{docs.length}</span>
                </button>
                {FILTERS.map((f) => {
                  const on = kind === f.id;
                  return (
                    <button key={f.id} onClick={() => setKind(f.id)} aria-pressed={on} className="flex h-11 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors" style={on ? { background: f.fg, color: 'var(--color-surface)' } : { background: f.bg, color: f.fg }}>
                      <f.icon size={16} strokeWidth={2} fill={f.id === 'fav' ? 'currentColor' : 'none'} />
                      {f.label}
                      <span className="text-xs opacity-70">{docs.filter(f.test).length}</span>
                    </button>
                  );
                })}
              </div>
            </section>

            {kindsPresent.length > 1 && (
              <section className="px-6">
                <div className="flex gap-2 overflow-x-auto py-1 [scrollbar-width:none] [mask-image:linear-gradient(to_right,black_calc(100%-24px),transparent)]" role="group" aria-label="Filter by type">
                  {(['all', ...kindsPresent] as const).map((k) => {
                    const on = activeKind === k;
                    return (
                      <button key={k} onClick={() => setKindFilter(k)} aria-pressed={on} className={`flex h-11 shrink-0 items-center rounded-full px-4 text-sm font-semibold transition-colors ${on ? 'bg-ink text-white' : 'border border-ink/10 bg-white text-ink'}`}>
                        {k === 'all' ? 'All types' : DOC_KINDS[k].label}
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            <section className="px-6">
              <button onClick={() => setSort(SORTS[(SORTS.findIndex((s) => s.id === sort) + 1) % SORTS.length].id)} aria-label={`Sort: ${SORTS.find((s) => s.id === sort)!.label}. Tap to change`} className="ml-auto mt-1 flex h-11 items-center gap-2 rounded-full px-3 text-sm font-semibold text-ink/70">
                <ArrowUpDown size={16} strokeWidth={2} />
                {SORTS.find((s) => s.id === sort)!.label}
              </button>
            </section>

            <section className="px-6">
              {attention.length > 0 && showAttention && (
                <div className="pt-4">
                  <span className="text-xs font-semibold uppercase tracking-[0.8px] text-warn-text">Needs attention · {attention.length}</span>
                  <div className="mt-2 rounded-xl border border-ink/5 bg-white px-4 shadow-card">{attention.map(row)}</div>
                </div>
              )}
              {(shown.length > 0 || !(attention.length > 0 && showAttention)) && (
                <div className="pt-4">
                  <span className="text-xs font-semibold uppercase tracking-[0.8px] text-ink/70">{attention.length > 0 && showAttention ? 'Other documents' : 'All documents'}</span>
                  {shown.length ? (
                    <div className="mt-2 rounded-xl border border-ink/5 bg-white px-4 shadow-card">{shown.map(row)}</div>
                  ) : (
                    <p className="py-6 text-center text-sm text-ink/70">Nothing matches</p>
                  )}
                </div>
              )}
            </section>
          </>
        )}
      </div>

      <button onClick={() => navigate('/documents/new')} aria-label="Add document" className="absolute bottom-[calc(24px+env(safe-area-inset-bottom))] right-6 flex size-14 items-center justify-center rounded-full bg-ink text-white shadow-card">
        <Plus size={26} strokeWidth={2} />
      </button>

      {viewDoc && <DocumentSheet doc={viewDoc} onClose={() => setViewing(null)} onEdit={() => navigate(`/documents/${viewDoc.id}/edit`)} />}
    </div>
  );
}
