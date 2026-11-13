import { useState } from 'react';
import { useDirtyGuard, useIsDirty } from '@/app/useDirtyGuard';
import type { ReactNode } from 'react';
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ChevronLeft, ClipboardPaste, Globe, Pin, StickyNote, Tag, Trash2, Type, X } from 'lucide-react';
import { confirmSheet, toastUndo } from '@/components/common/Feedback';
import type { LucideIcon } from 'lucide-react';
import { LinkIcon } from '../components/LinkSheet';
import { LINK_CATEGORIES, canonicalUrl, domainOf, guessCategory, linkTags, linksStore, normalizeUrl, titleFromUrl, useLinks } from '../data';
import type { LinkCategory } from '../types';
import { usePersistReady } from '@/services/persist';
import { Capacitor } from '@capacitor/core';
import { Clipboard } from '@capacitor/clipboard';

const rowClass =
  'flex h-14 min-w-0 items-center gap-3 rounded-lg border border-ink/10 bg-white px-4 shadow-sm focus-within:ring-2 focus-within:ring-mod-links/30';
const inputClass = 'min-w-0 grow bg-transparent text-sm outline-none placeholder:text-ink/60';

function Field({ label, error, children }: { label: string; error?: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-xs font-semibold text-ink/70">{label}</span>
      {children}
      {error && <span className="text-xs text-danger">{error}</span>}
    </div>
  );
}

function Row({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return (
    <div className={rowClass}>
      <Icon size={20} strokeWidth={2} className="shrink-0 text-ink/60" />
      {children}
    </div>
  );
}

function AddLinkPageForm() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const links = useLinks();
  const link = id ? links.find((l) => l.id === id) : undefined;
  const [searchParams] = useSearchParams();
  const [url, setUrl] = useState(link?.url ?? searchParams.get('url') ?? '');
  const [title, setTitle] = useState(link?.title ?? '');
  const [description, setDescription] = useState(link?.description ?? '');
  const [tags, setTags] = useState<string[]>(link?.tags ?? []);
  const [tagDraft, setTagDraft] = useState('');
  const [pinned, setPinned] = useState(link?.pinned ?? false);
  const [touched, setTouched] = useState(false);
  const [cat, setCat] = useState<LinkCategory | null>(link?.category ?? null);
  const [catManual, setCatManual] = useState(false);
  const [dupAck, setDupAck] = useState(false);
  const [pasteError, setPasteError] = useState('');

  const guardedBack = useDirtyGuard(useIsDirty({ url, title, description, tags, pinned, tagDraft, cat }), () => navigate('/links'));
  if (id && !link) return <Navigate to="/links" replace />;

  const normalized = normalizeUrl(url);
  const suggestions = linkTags(links).filter((t) => !tags.includes(t) && t.includes(tagDraft.trim().toLowerCase())).slice(0, 6);

  const addTag = (raw: string) => {
    const t = raw.trim().replace(/^#/, '').toLowerCase();
    if (t && !tags.includes(t)) setTags([...tags, t]);
    setTagDraft('');
  };

  const duplicate = normalized ? links.some((l) => l.id !== link?.id && canonicalUrl(l.url) === canonicalUrl(normalized)) : false;
  const category: LinkCategory = catManual && cat ? cat : link && normalized && link.url === normalized && link.category ? link.category : guessCategory(normalized ?? '');

  const remove = async () => {
    if (!link) return;
    const ok = await confirmSheet({ title: 'Delete this link?', message: link.title, confirmLabel: 'Delete', danger: true });
    if (!ok) return;
    const copy = link;
    linksStore.remove(copy.id);
    navigate('/links', { replace: true });
    toastUndo('Link deleted', () => linksStore.restore(copy));
  };

  const paste = async () => {
    setPasteError('');
    try {
      const t = Capacitor.isNativePlatform() ? (await Clipboard.read()).value : await navigator.clipboard.readText();
      if (t) {
        setUrl(t.trim());
        setDupAck(false);
      } else setPasteError('Clipboard is empty');
    } catch {
      setPasteError("Couldn't read the clipboard. Paste manually.");
    }
  };

  const save = () => {
    setTouched(true);
    if (!normalized) return;
    if (duplicate && !dupAck) {
      setDupAck(true);
      return;
    }
    const finalTags = tagDraft.trim() ? [...new Set([...tags, tagDraft.trim().replace(/^#/, '').toLowerCase()])] : tags;
    linksStore.save({
      ...(link ?? {}),
      url: normalized,
      title: title.trim() || titleFromUrl(normalized),
      description: description.trim(),
      tags: finalTags,
      pinned,
      category,
      siteName: link && link.url === normalized ? link.siteName : undefined,
    });
    navigate('/links', { replace: true });
  };

  const preview = { id: '', url: normalized ?? '', title: '', description: '', tags: [], pinned: false, createdAt: 0 };

  return (
    <div className="relative mx-auto h-dvh max-w-[430px] overflow-hidden bg-canvas text-ink">
      <div className="pointer-events-none absolute -right-20 -top-28 size-80 rounded-full bg-ok/15 opacity-80 blur-3xl" />
      <div className="pointer-events-none absolute -left-28 top-64 size-72 rounded-full bg-mod-links/15 opacity-70 blur-3xl" />

      <div className="relative h-full overflow-y-auto pb-28 [scrollbar-width:none]">
        <header className="grid grid-cols-[44px_1fr_44px] items-center gap-4 px-6 pt-6">
          <button onClick={guardedBack} aria-label="Back to Links" className="flex size-11 items-center justify-center rounded-full border border-ink/10 bg-white shadow-sm">
            <ChevronLeft size={22} strokeWidth={2} />
          </button>
          <h1 className="text-center font-display text-title font-semibold tracking-[-0.8px]">{link ? 'Edit link' : 'New link'}</h1>
          <button
            type="button"
            onClick={() => setPinned((p) => !p)}
            aria-label={pinned ? 'Unpin' : 'Pin to top'}
            aria-pressed={pinned}
            className={`flex size-11 items-center justify-center rounded-full border transition-colors ${pinned ? 'border-warn/50 bg-warn/20 text-warn-text' : 'border-ink/10 bg-white text-ink'}`}
          >
            <Pin size={20} strokeWidth={2} fill={pinned ? 'currentColor' : 'none'} />
          </button>
        </header>

        <div className="flex flex-col gap-4 px-6 pt-6">
          <Field label="Web address" error={touched && !normalized ? (url.trim() ? 'Enter a valid web address' : 'Web address is required') : undefined}>
            <div className="flex items-center gap-3">
              {normalized ? <LinkIcon link={preview} size={56} /> : <span className="flex size-14 shrink-0 items-center justify-center rounded-lg bg-elevated text-muted"><Globe size={26} strokeWidth={2} /></span>}
              <div className={`${rowClass} grow${touched && !normalized ? ' border-danger!' : ''}`}>
                <Globe size={20} strokeWidth={2} className="shrink-0 text-ink/60" />
                <input className={inputClass} value={url} onChange={(e) => { setUrl(e.target.value); setDupAck(false); }} placeholder="https://…" aria-label="Web address" inputMode="url" autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete="off" enterKeyHint="next" autoFocus={!link} />
                <button type="button" onClick={paste} aria-label="Paste from clipboard" className="-mr-3 flex size-11 shrink-0 items-center justify-center rounded-full text-ink/70"><ClipboardPaste size={20} strokeWidth={2} /></button>
              </div>
            </div>
            {pasteError && <span className="text-xs text-danger">{pasteError}</span>}
            {normalized && <span className="text-xs text-ink/70">{domainOf(normalized)}</span>}
            {duplicate && <span className="text-xs text-warn-text">You already saved this link. {dupAck ? 'Tap Save again to add it anyway.' : ''}</span>}
          </Field>

          <Field label="Title">
            <Row icon={Type}>
              <input className={inputClass} value={title} onChange={(e) => setTitle(e.target.value)} placeholder={normalized ? `Defaults to "${titleFromUrl(normalized)}"` : 'Optional'} aria-label="Title" enterKeyHint="next" />
            </Row>
          </Field>

          <Field label="Category">
            <div className="flex gap-2 overflow-x-auto py-1 [scrollbar-width:none]">
              {LINK_CATEGORIES.map((c) => {
                const on = category === c.id;
                return (
                  <button key={c.id} type="button" onClick={() => { setCat(c.id); setCatManual(true); }} aria-pressed={on} className="flex h-11 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-semibold" style={on ? { background: c.fg, color: 'var(--color-surface)' } : { background: c.bg, color: c.fg }}>
                    <c.icon size={16} strokeWidth={2} />
                    {c.label}
                  </button>
                );
              })}
            </div>
          </Field>

          <Field label="Tags">
            {tags.length > 0 && (
              <ul className="flex flex-wrap gap-2">
                {tags.map((t) => (
                  <li key={t} className="flex h-10 items-center gap-1 rounded-full bg-mod-links/15 pl-3 pr-1 text-xs font-semibold text-mod-links">
                    #{t}
                    <button onClick={() => setTags(tags.filter((x) => x !== t))} aria-label={`Remove ${t}`} className="flex size-11 -my-1.5 items-center justify-center rounded-full"><X size={14} strokeWidth={2} /></button>
                  </li>
                ))}
              </ul>
            )}
            <Row icon={Tag}>
              <input
                className={inputClass}
                value={tagDraft}
                onChange={(e) => {
                  const v = e.target.value;
                  if (v.includes(',')) {
                    const parts = v.split(',');
                    const rest = parts.pop() ?? '';
                    const next = [...tags];
                    parts.forEach((p) => {
                      const t = p.trim().replace(/^#/, '').toLowerCase();
                      if (t && !next.includes(t)) next.push(t);
                    });
                    setTags(next);
                    setTagDraft(rest);
                  } else setTagDraft(v);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ',') {
                    e.preventDefault();
                    addTag(tagDraft);
                  }
                }}
                placeholder="docs, tools, reading… (Enter to add)"
                aria-label="Tags"
                autoCapitalize="none"
                autoCorrect="off"
                enterKeyHint="done"
              />
            </Row>
            {suggestions.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {suggestions.map((t) => <button key={t} type="button" onClick={() => addTag(t)} className="h-11 rounded-full border border-ink/10 bg-white px-3 text-xs font-semibold text-ink/70">#{t}</button>)}
              </div>
            )}
          </Field>

          <Field label="Why save it">
            <div className="flex gap-3 rounded-lg border border-ink/10 bg-white px-4 py-4 shadow-sm focus-within:ring-2 focus-within:ring-mod-links/30">
              <StickyNote size={20} strokeWidth={2} className="shrink-0 text-ink/60" />
              <textarea rows={3} className={`${inputClass} resize-none`} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What's useful here" aria-label="Why save it" />
            </div>
          </Field>
        </div>
      </div>

      <div className="save-bar absolute inset-x-0 bottom-0 flex gap-3 px-6 pt-6">
        {link && (
          <button onClick={remove} className="flex h-14 shrink-0 items-center justify-center gap-2 rounded-full bg-danger/15 px-6 text-sm font-semibold text-danger">
            <Trash2 size={18} strokeWidth={2} />
            Delete
          </button>
        )}
        <button onClick={save} className="h-14 grow rounded-full bg-ink text-sm font-semibold text-white shadow-card">
          {duplicate && dupAck ? 'Save anyway' : link ? 'Save changes' : 'Save link'}
        </button>
      </div>
    </div>
  );
}

export default function AddLinkPage() {
  const ready = usePersistReady();
  const { id } = useParams();
  if (id && !ready) return null;
  return <AddLinkPageForm />;
}
