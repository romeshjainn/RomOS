import { useRef, useState } from 'react';
import { useDirtyGuard } from '@/app/useDirtyGuard';
import type { ReactNode } from 'react';
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Bold, CalendarDays, ChevronLeft, Code, Code2, Copy, Folder, Heading, Italic, List, ListChecks, Pin, Trash2, Type } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { formatDate, fromISODate, journalFor, kindOf, notesStore, todayISO, useNotes } from '../data';
import { LANGUAGES, MOODS, NOTE_CATEGORIES, type NoteKind } from '../types';
import { usePersistReady } from '@/services/persist';
import { GrowTextarea } from '../components/GrowTextarea';
import { deleteNoteWithUndo } from '../utils/actions';
import { countWords, relativeTime } from '../utils/format';

import { FieldError } from '@/components/common/FieldError';

const rowClass =
  'flex h-14 min-w-0 items-center gap-3 rounded-2xl border border-ink/10 bg-white px-4 shadow-sm focus-within:ring-2 focus-within:ring-accent-strong/30';
const inputClass = 'min-w-0 grow bg-transparent text-sm outline-none placeholder:text-ink/60';
const areaClass = 'rounded-2xl border border-ink/10 bg-white px-4 py-4 shadow-sm focus-within:ring-2 focus-within:ring-accent-strong/30';

const TITLES: Record<NoteKind, string> = { note: 'note', journal: 'journal entry', snippet: 'snippet' };
const KINDS: { id: NoteKind; label: string }[] = [
  { id: 'note', label: 'Note' },
  { id: 'journal', label: 'Journal' },
  { id: 'snippet', label: 'Code' },
];

const TOOLS = [
  { id: 'bold', label: 'Bold', icon: Bold },
  { id: 'italic', label: 'Italic', icon: Italic },
  { id: 'heading', label: 'Heading', icon: Heading },
  { id: 'list', label: 'Bulleted list', icon: List },
  { id: 'check', label: 'Checkbox', icon: ListChecks },
  { id: 'code', label: 'Code', icon: Code },
] as const;
type Tool = (typeof TOOLS)[number]['id'];
const LINE_PREFIX: Partial<Record<Tool, string>> = { heading: '## ', list: '- ', check: '- [ ] ' };

function Field({ label, error, children }: { label: string; error?: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-xs font-semibold text-ink/70">{label}</span>
      {children}
      <FieldError message={error} />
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

export default function AddNotePage() {
  const { id } = useParams<{ id: string }>();
  const ready = usePersistReady();
  if (id && !ready) return <div aria-busy="true" className="h-dvh bg-canvas" />;
  return <AddNoteForm />;
}

function AddNoteForm() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const [params] = useSearchParams();
  const notes = useNotes();
  const note = id ? notes.find((n) => n.id === id) : undefined;

  const pk = params.get('kind');
  const initialKind: NoteKind = pk === 'journal' || pk === 'snippet' ? pk : 'note';

  const [kind, setKind] = useState<NoteKind>(note ? kindOf(note) : initialKind);
  const [title, setTitle] = useState(note?.title ?? '');
  const [body, setBody] = useState(note?.body ?? '');
  const [category, setCategory] = useState(note?.category ?? 'General');
  const areaRef = useRef<HTMLTextAreaElement | null>(null);
  const [newCat, setNewCat] = useState('');
  const [pinned, setPinned] = useState(note?.pinned ?? false);
  const [date, setDate] = useState(note?.date ?? params.get('date') ?? todayISO());
  const [mood, setMood] = useState(note?.mood ?? 0);
  const [language, setLanguage] = useState(note?.language ?? 'JavaScript');
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');

  const categories = [...new Set([...NOTE_CATEGORIES, ...notes.map((n) => n.category), category])];

  const hasContent = !!(title.trim() || body.trim() || newCat.trim() || mood);
  const dirty = note
    ? kind !== kindOf(note) ||
      (kind !== 'journal' && title.trim() !== note.title.trim()) ||
      body.trim() !== note.body.trim() ||
      (kind !== 'journal' && pinned !== note.pinned) ||
      (kind === 'journal' && (mood !== (note.mood ?? 0) || (date || todayISO()) !== (note.date ?? todayISO()))) ||
      (kind === 'snippet' && language !== (note.language ?? 'JavaScript')) ||
      (kind === 'note' && (category !== (note.category ?? 'General') || !!newCat.trim()))
    : hasContent || (kind !== 'journal' && pinned);
  const goBack = useDirtyGuard(dirty, () => navigate('/notes'));
  if (id && !note) return <Navigate to="/notes" replace />;

  const dupErr = error.startsWith('A journal entry') ? error : '';
  const contentErr = dupErr ? '' : error;
  const areaErr = `${areaClass}${contentErr ? ' border-danger!' : ''}`;

  const save = () => {
    const entryDate = date || todayISO();
    if (kind === 'journal') {
      const dup = journalFor(notes, entryDate);
      if (dup && dup.id !== note?.id) return setError('A journal entry already exists for this date');
    }
    if (kind === 'journal' && !body.trim() && !mood) return setError('Pick a mood or write something first');
    const first = body.trim().split('\n')[0].replace(/^#+\s*/, '').slice(0, 80);
    const t = title.trim() || (kind === 'journal' ? formatDate(fromISODate(entryDate), true) : first);
    if (!t) return setError('Write something first');
    notesStore.save({
      ...(note ?? {}),
      kind,
      title: t,
      body,
      category: (kind === 'note' ? (newCat.trim() || category).trim() || 'General' : undefined) as string,
      pinned: kind === 'journal' ? false : pinned,
      date: kind === 'journal' ? entryDate : undefined,
      mood: kind === 'journal' && mood ? mood : undefined,
      language: kind === 'snippet' ? language : undefined,
    });
    navigate('/notes');
  };

  const remove = () => {
    if (note) void deleteNoteWithUndo(note, () => navigate('/notes'));
  };

  const applyTool = (tool: Tool) => {
    const el = areaRef.current;
    if (!el) return;
    const v = body;
    const a = el.selectionStart;
    const b = el.selectionEnd;
    let next = v;
    let selA = a;
    let selB = b;
    const prefix = LINE_PREFIX[tool];
    if (prefix) {
      const start = v.lastIndexOf('\n', a - 1) + 1;
      const endIdx = v.indexOf('\n', b);
      const end = endIdx === -1 ? v.length : endIdx;
      const lines = v.slice(start, end).split('\n');
      const all = lines.every((l) => l.startsWith(prefix));
      const out = lines.map((l) => (all ? l.slice(prefix.length) : l.startsWith(prefix) ? l : prefix + l));
      const joined = out.join('\n');
      next = v.slice(0, start) + joined + v.slice(end);
      const delta = joined.length - (end - start);
      selA = Math.max(start, a + (out[0].length - lines[0].length));
      selB = Math.max(selA, b + delta);
    } else {
      const sel = v.slice(a, b);
      const multi = tool === 'code' && sel.includes('\n');
      const [l, r] = tool === 'bold' ? ['**', '**'] : tool === 'italic' ? ['_', '_'] : multi ? ['```\n', '\n```'] : ['`', '`'];
      const inner = sel || (tool === 'bold' ? 'bold' : tool === 'italic' ? 'italic' : 'code');
      next = v.slice(0, a) + l + inner + r + v.slice(b);
      selA = a + l.length;
      selB = selA + inner.length;
    }
    setBody(next);
    setError('');
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(selA, selB);
    });
  };

  const onFieldFocus = (e: React.FocusEvent<HTMLElement>) => {
    const t = e.target;
    if (!(t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement)) return;
    if (t instanceof HTMLTextAreaElement && t.offsetHeight > (window.visualViewport?.height ?? window.innerHeight) * 0.5) return;
    setTimeout(() => t.scrollIntoView({ block: 'center', behavior: 'smooth' }), 300);
  };

  const words = countWords(body);
  const footer = (
    <p className="px-1 text-xs text-ink/70">
      {words} {words === 1 ? 'word' : 'words'} · {body.length} {body.length === 1 ? 'character' : 'characters'}
      {note ? ` · Edited ${relativeTime(note.updatedAt)}` : ''}
    </p>
  );

  const toolbar = (
    <div className="-mx-6 flex gap-1 overflow-x-auto px-6 [scrollbar-width:none]" role="toolbar" aria-label="Formatting">
      {TOOLS.map((t) => (
        <button key={t.id} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => applyTool(t.id)} aria-label={t.label} className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-ink/10 bg-white text-ink shadow-sm active:bg-canvas">
          <t.icon size={19} strokeWidth={2} />
        </button>
      ))}
    </div>
  );

  const pill = (on: boolean) => `flex h-11 shrink-0 items-center rounded-full px-4 text-sm font-semibold transition-colors ${on ? 'bg-ink text-white' : 'border border-ink/10 bg-white text-ink'}`;

  return (
    <div className="relative mx-auto h-dvh max-w-[430px] overflow-hidden bg-canvas text-ink">
      <div className="pointer-events-none absolute -right-20 -top-28 size-80 rounded-full bg-mod-notes/15 opacity-80 blur-3xl" />
      <div className="pointer-events-none absolute -left-28 top-64 size-72 rounded-full bg-mod-notes/15 opacity-80 blur-3xl" />

      <div className="relative h-full overflow-y-auto pb-[calc(140px+env(safe-area-inset-bottom))] [scrollbar-width:none]">
        <header className="grid grid-cols-[44px_1fr_44px] items-center gap-4 px-6 pt-6">
          <button onClick={goBack} aria-label="Back to Notes" className="flex size-11 items-center justify-center rounded-full border border-ink/10 bg-white shadow-sm">
            <ChevronLeft size={22} strokeWidth={2} />
          </button>
          <h1 className="text-center font-display text-title font-semibold tracking-[-0.8px]">{note ? `Edit ${TITLES[kind]}` : `New ${TITLES[kind]}`}</h1>
          {kind === 'journal' ? <span aria-hidden="true" /> : <button
            type="button"
            onClick={() => setPinned((p) => !p)}
            aria-label={pinned ? 'Unpin' : 'Pin to top'}
            aria-pressed={pinned}
            className={`flex size-11 items-center justify-center rounded-full border transition-colors ${pinned ? 'border-mod-ideas/40 bg-mod-ideas/15 text-mod-ideas' : 'border-ink/10 bg-white text-ink'}`}
          >
            <Pin size={20} strokeWidth={2} fill={pinned ? 'currentColor' : 'none'} />
          </button>}
        </header>

        <div className="flex flex-col gap-4 px-6 pt-6" onFocusCapture={onFieldFocus}>
          {(!note || kindOf(note) !== 'journal') && (
            <Field label={note ? 'Move to' : 'Type'}>
              <div className="flex gap-2">
                {KINDS.filter((k) => !note || k.id !== 'journal').map((k) => <button key={k.id} type="button" onClick={() => { setKind(k.id); setError(''); }} aria-pressed={kind === k.id} className={pill(kind === k.id)}>{k.label}</button>)}
              </div>
            </Field>
          )}

          {kind === 'journal' ? (
            <>
              <Field label="How was the day?">
                <div className="flex gap-2" role="radiogroup" aria-label="Mood">
                  {MOODS.map((m, i) => (
                    <button key={m} type="button" role="radio" aria-checked={mood === i + 1} onClick={() => setMood(mood === i + 1 ? 0 : i + 1)} className={`h-14 grow rounded-2xl text-2xl transition ${mood === i + 1 ? 'scale-105 bg-mod-notes/15 ring-2 ring-mod-events/40' : 'border border-ink/10 bg-white opacity-80'}`}>{m}</button>
                  ))}
                </div>
              </Field>
              <Field label="Date" error={dupErr}>
                <Row icon={CalendarDays} invalid={!!dupErr}>
                  <input type="date" className={inputClass} value={date} onChange={(e) => { setDate(e.target.value); setError(''); }} aria-label="Entry date" />
                </Row>
              </Field>
              <Field label="Entry" error={contentErr}>
                {toolbar}
                <div className={areaErr}>
                  <GrowTextarea areaRef={areaRef} rows={9} autoFocus={!note} className={`${inputClass} block w-full resize-none overflow-hidden`} value={body} onChange={(e) => { setBody(e.target.value); setError(''); }} placeholder="What happened today? What are you grateful for?" aria-label="Entry" />
                </div>
                {footer}
              </Field>
            </>
          ) : (
            <>
              <Field label="Title">
                <Row icon={Type} invalid={!!contentErr}>
                  <input className={inputClass} value={title} onChange={(e) => { setTitle(e.target.value); setError(''); }} placeholder={kind === 'snippet' ? 'Snippet name, e.g. Docker cleanup' : 'Title'} aria-label="Title" autoFocus={!note} />
                </Row>
              </Field>

              <Field label={kind === 'snippet' ? 'Code' : 'Note'} error={contentErr}>
                {kind !== 'snippet' && toolbar}
                <div className={areaErr}>
                  <GrowTextarea
                    areaRef={areaRef}
                    rows={kind === 'snippet' ? 10 : 9}
                    className={`${inputClass} block w-full resize-none overflow-hidden ${kind === 'snippet' ? 'whitespace-pre font-mono text-[13px]' : ''}`}
                    value={body}
                    onChange={(e) => { setBody(e.target.value); setError(''); }}
                    placeholder={kind === 'snippet' ? 'Paste code here' : 'Write in Markdown: **bold**, - lists, - [ ] checkboxes…'}
                    aria-label={kind === 'snippet' ? 'Code' : 'Note'}
                    spellCheck={kind !== 'snippet'}
                  />
                </div>
                {footer}
                {kind === 'snippet' && body && (
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(body);
                      } catch {
                        return;
                      }
                      setCopied(true);
                      setTimeout(() => setCopied(false), 1500);
                    }}
                    className={`flex h-11 items-center justify-center gap-2 rounded-full text-sm font-semibold ${copied ? 'bg-ok/15 text-ok-text' : 'bg-white text-ink shadow-[inset_0_0_0_1px_rgba(17,17,19,0.1)]'}`}
                  >
                    <Copy size={17} strokeWidth={2} /> {copied ? 'Copied' : 'Copy code'}
                  </button>
                )}
              </Field>

              {kind === 'snippet' && (
                <Field label="Language">
                  <div className="-mx-6 flex gap-2 overflow-x-auto px-6 py-1 [scrollbar-width:none]">
                    {LANGUAGES.map((l) => (
                      <button key={l} type="button" onClick={() => setLanguage(l)} aria-pressed={language === l} className={`${pill(language === l)} gap-2`}>
                        {language === l && <Code2 size={16} strokeWidth={2} />}
                        {l}
                      </button>
                    ))}
                  </div>
                </Field>
              )}

              {kind === 'note' && <Field label="Category">
                <div className="-mx-6 flex gap-2 overflow-x-auto px-6 py-1 [scrollbar-width:none]">
                  {categories.map((c) => <button key={c} type="button" onClick={() => { setCategory(c); setNewCat(''); }} aria-pressed={category === c && !newCat.trim()} className={pill(category === c && !newCat.trim())}>{c}</button>)}
                </div>
                <Row icon={Folder}>
                  <input className={inputClass} value={newCat} onChange={(e) => setNewCat(e.target.value)} placeholder="Or add a new category" aria-label="New category" autoCapitalize="words" />
                </Row>
              </Field>}
            </>
          )}
        </div>
      </div>

      <div className="absolute inset-x-0 bottom-0 flex gap-3 px-6 pb-[calc(24px+env(safe-area-inset-bottom))] pt-8">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-gradient-to-t from-canvas via-canvas/80 to-transparent backdrop-blur-md [mask-image:linear-gradient(to_top,black_65%,transparent)]" />
        {note && (
          <button onClick={remove} className="relative flex h-14 shrink-0 items-center justify-center gap-2 rounded-full bg-danger/15 px-6 text-sm font-semibold text-danger">
            <Trash2 size={18} strokeWidth={2} />
            Delete
          </button>
        )}
        <button onClick={save} className="relative h-14 grow rounded-full bg-ink text-sm font-semibold text-white shadow-[0_12px_32px_rgba(17,17,19,0.3),inset_0_1px_0_rgba(255,255,255,0.25)]">
          {note ? 'Save changes' : `Save ${TITLES[kind]}`}
        </button>
      </div>
    </div>
  );
}
