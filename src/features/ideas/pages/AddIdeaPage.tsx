import { useState } from 'react';
import { useDirtyGuard, useIsDirty } from '@/app/useDirtyGuard';
import type { ReactNode } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { ArrowUpRight, ChevronLeft, Lightbulb, StickyNote, Tag, Trash2, X } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { PromoteSheet, PromotedChip } from '../components/Promote';
import { Stars } from '../components/Stars';
import { confirmSheet, toastUndo } from '@/components/common/Feedback';
import { promoteIdea } from '../promote';
import type { PromoteKind } from '../promote';
import { allTags, centerOnFocus, ideasStore, useIdeas } from '../data';
import { IDEA_STATUSES } from '../types';
import type { IdeaStatus } from '../types';
import { usePersistReady } from '@/services/persist';

const rowClass =
  'flex h-14 min-w-0 items-center gap-3 rounded-2xl border border-ink/10 bg-white px-4 shadow-sm focus-within:ring-2 focus-within:ring-accent-strong/30';
const inputClass = 'min-w-0 grow bg-transparent text-base outline-none placeholder:text-ink/60';

function Field({ label, error, children }: { label: string; error?: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-xs font-semibold text-ink/70">{label}</span>
      {children}
      {error && <span className="text-xs text-danger">{error}</span>}
    </div>
  );
}

function Row({ icon: Icon, children, invalid = false }: { icon: LucideIcon; children: ReactNode; invalid?: boolean }) {
  return (
    <div className={`${rowClass}${invalid ? ' border-danger!' : ''}`}>
      <Icon size={20} strokeWidth={2} className="shrink-0 text-ink/70" />
      {children}
    </div>
  );
}

function AddIdeaPageForm() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const ideas = useIdeas();
  const idea = id ? ideas.find((i) => i.id === id) : undefined;
  const [title, setTitle] = useState(idea?.title ?? '');
  const [details, setDetails] = useState(idea?.details ?? '');
  const [tags, setTags] = useState<string[]>(idea?.tags ?? []);
  const [tagDraft, setTagDraft] = useState('');
  const [status, setStatus] = useState<IdeaStatus>(idea?.status ?? 'new');
  const [rating, setRating] = useState(idea?.rating ?? 0);
  const [touched, setTouched] = useState(false);
  const [promoting, setPromoting] = useState(false);

  const guardedBack = useDirtyGuard(useIsDirty({ title, details, tags, status, rating, tagDraft }), () => navigate('/ideas'));
  if (id && !idea) return <Navigate to="/ideas" replace />;

  const suggestions = allTags(ideas).filter((t) => !tags.includes(t) && t.includes(tagDraft.trim().toLowerCase())).slice(0, 6);
  const parseTags = (raw: string) => raw.split(/[,\n]+/).map((x) => x.trim().replace(/^#/, '').toLowerCase()).filter(Boolean);
  const addTag = (raw: string) => {
    setTags([...new Set([...tags, ...parseTags(raw)])]);
    setTagDraft('');
  };

  const remove = async () => {
    if (!idea) return;
    const ok = await confirmSheet({ title: 'Delete this idea?', message: idea.title, confirmLabel: 'Delete', danger: true });
    if (!ok) return;
    const snapshot = idea;
    ideasStore.remove(snapshot.id);
    navigate('/ideas');
    toastUndo('Idea deleted', () => ideasStore.restore(snapshot));
  };

  const promote = (kind: PromoteKind) => {
    if (!idea) return;
    if (!title.trim()) return setTouched(true);
    promoteIdea({ ...idea, title, details, tags, status, rating }, kind, navigate);
    setPromoting(false);
    navigate('/ideas');
  };

  const save = () => {
    setTouched(true);
    if (!title.trim()) return;
    ideasStore.save({ ...(idea ?? {}), title: title.trim(), details, tags: [...new Set([...tags, ...parseTags(tagDraft)])], status, rating });
    navigate('/ideas');
  };

  return (
    <div className="relative mx-auto h-dvh max-w-[430px] overflow-hidden bg-canvas text-ink">
      <div className="pointer-events-none absolute -right-20 -top-28 size-80 rounded-full bg-mod-ideas/15 opacity-80 blur-3xl" />
      <div className="pointer-events-none absolute -left-28 top-64 size-72 rounded-full bg-accent-soft opacity-80 blur-3xl" />

      <div onFocusCapture={centerOnFocus} className="relative h-full overflow-y-auto pb-[calc(128px+env(safe-area-inset-bottom))] [scrollbar-width:none]">
        <header className="grid grid-cols-[44px_1fr_44px] items-center gap-4 px-6 pt-6">
          <button onClick={guardedBack} aria-label="Back to Ideas" className="flex size-11 items-center justify-center rounded-full border border-ink/10 bg-white shadow-sm">
            <ChevronLeft size={22} strokeWidth={2} />
          </button>
          <h1 className="text-center font-display text-title font-semibold tracking-[-0.8px]">{idea ? 'Edit idea' : 'New idea'}</h1>
          <span aria-hidden="true" />
        </header>

        <div className="flex flex-col gap-4 px-6 pt-6">
          <Field label="Idea" error={touched && !title.trim() ? "What's the idea?" : undefined}>
            <Row icon={Lightbulb} invalid={touched && !title.trim()}>
              <input className={inputClass} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="What's the idea?" aria-label="Idea" autoFocus={!idea} enterKeyHint="next" autoCapitalize="sentences" />
            </Row>
          </Field>

          <Field label="Details">
            <div className="flex gap-3 rounded-2xl border border-ink/10 bg-white px-4 py-4 shadow-sm focus-within:ring-2 focus-within:ring-accent-strong/30">
              <StickyNote size={20} strokeWidth={2} className="shrink-0 text-ink/70" />
              <textarea rows={4} className={`${inputClass} resize-none`} value={details} onChange={(e) => setDetails(e.target.value)} placeholder="The problem, who it's for, first steps…" aria-label="Details" autoCapitalize="sentences" />
            </div>
          </Field>

          <Field label="Excitement">
            <div className="flex items-center justify-between rounded-2xl border border-ink/10 bg-white px-2 shadow-sm">
              <Stars value={rating} onChange={setRating} size={26} />
              <span className="pr-3 text-xs text-ink/70">{rating ? `${rating} of 5` : 'Not rated'}</span>
            </div>
          </Field>

          <Field label="Status">
            <div className="flex flex-wrap gap-2">
              {IDEA_STATUSES.map((s) => {
                const on = status === s.id;
                return (
                  <button key={s.id} type="button" onClick={() => setStatus(s.id)} aria-pressed={on} className="h-11 rounded-full px-4 text-sm font-semibold transition-colors" style={on ? { background: s.fg, color: '#FFFFFF' } : { background: s.bg, color: s.fg }}>
                    {s.label}
                  </button>
                );
              })}
            </div>
          </Field>

          {idea && (
            <Field label="Promote">
              {idea.promotedTo ? (
                <div><PromotedChip idea={idea} onOpen={navigate} /></div>
              ) : (
                <button type="button" onClick={() => setPromoting(true)} className="flex h-12 items-center justify-center gap-2 rounded-2xl bg-mod-ideas/15 text-sm font-semibold text-mod-ideas">
                  <ArrowUpRight size={18} strokeWidth={2} /> Promote to…
                </button>
              )}
            </Field>
          )}

          <Field label="Tags">
            {tags.length > 0 && (
              <ul className="flex flex-wrap gap-2">
                {tags.map((t) => (
                  <li key={t} className="flex h-10 items-center gap-1 rounded-full bg-accent-soft pl-3 pr-1 text-xs font-semibold text-accent-strong">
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
                onChange={(e) => (e.target.value.includes(',') ? addTag(e.target.value) : setTagDraft(e.target.value))}
                onBlur={() => tagDraft.trim() && addTag(tagDraft)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ',') {
                    e.preventDefault();
                    addTag(tagDraft);
                  }
                }}
                placeholder="side-project, business… (Enter to add)"
                aria-label="Tags"
                autoCapitalize="none"
                enterKeyHint="done"
              />
            </Row>
            {suggestions.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {suggestions.map((t) => <button key={t} type="button" onClick={() => addTag(t)} className="h-11 rounded-full border border-ink/10 bg-white px-3 text-xs font-semibold text-ink/70">#{t}</button>)}
              </div>
            )}
          </Field>
        </div>
      </div>

      <div className="absolute inset-x-0 bottom-0 flex gap-3 bg-gradient-to-t from-canvas via-canvas/85 to-transparent px-6 pb-[calc(24px+env(safe-area-inset-bottom))] pt-8 backdrop-blur-md">
        {idea && (
          <button onClick={remove} className="flex h-14 shrink-0 items-center justify-center gap-2 rounded-full bg-danger/15 px-6 text-sm font-semibold text-danger">
            <Trash2 size={18} strokeWidth={2} />
            Delete
          </button>
        )}
        <button onClick={save} className="h-14 grow rounded-full bg-ink text-sm font-semibold text-white shadow-[0_12px_32px_rgba(17,17,19,0.3),inset_0_1px_0_rgba(255,255,255,0.25)]">
          {idea ? 'Save changes' : 'Save idea'}
        </button>
      </div>
      {promoting && <PromoteSheet onClose={() => setPromoting(false)} onPick={promote} />}
    </div>
  );
}

export default function AddIdeaPage() {
  const ready = usePersistReady();
  const { id } = useParams();
  if (id && !ready) return null;
  return <AddIdeaPageForm />;
}
