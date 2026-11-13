import { useState } from 'react';
import type { FocusEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft, CircleCheck, Link2, Lightbulb, Scale, Send, StickyNote, Target, Trash2 } from 'lucide-react';
import { toastUndo } from '@/components/common/Feedback';
import { goalsStore } from '@/features/goals/data';
import { decisionsStore, ideasStore, newOption } from '@/features/ideas/data';
import { linksStore, normalizeUrl, titleFromUrl } from '@/features/links/data';
import { notesStore } from '@/features/notes/data';
import { tasksStore } from '@/features/tasks/data';
import { inboxStore, splitCapture, useInbox } from '../data';
import type { InboxItem } from '../data';

const DESTINATIONS = [
  { id: 'idea', label: 'Idea', icon: Lightbulb, tint: '#b49af0', fg: '#7a4fd6' },
  { id: 'note', label: 'Note', icon: StickyNote, tint: '#f7c776', fg: '#d9791f' },
  { id: 'goal', label: 'Goal', icon: Target, tint: '#f9b277', fg: '#e2711a' },
  { id: 'task', label: 'Task', icon: CircleCheck, tint: '#9a8cf2', fg: '#5b4fd6' },
  { id: 'decision', label: 'Decision', icon: Scale, tint: '#8fc7f0', fg: '#2b7bb9' },
  { id: 'link', label: 'Save as link', icon: Link2, tint: '#7fd1b9', fg: '#1f8f6e' },
] as const;

type Dest = (typeof DESTINATIONS)[number]['id'];

const asUrl = (text: string) => {
  const t = text.trim();
  if (!/^\S+$/.test(t) || !(/^https?:\/\//i.test(t) || /^www\./i.test(t) || t.includes('/'))) return undefined;
  return normalizeUrl(t);
};

function moveTo(item: InboxItem, dest: Dest) {
  const { title, rest } = splitCapture(item.text);
  let undo: () => void;
  if (dest === 'idea') {
    ideasStore.save({ title, details: rest, tags: [], status: 'new', rating: 0 });
    const id = ideasStore.getSnapshot()[0].id;
    undo = () => ideasStore.remove(id);
  } else if (dest === 'note') {
    notesStore.save({ kind: 'note', title, body: rest, category: 'General', pinned: false });
    const id = notesStore.getSnapshot()[0].id;
    undo = () => notesStore.remove(id);
  } else if (dest === 'goal') {
    goalsStore.save({ title, area: 'personal', why: rest, mode: 'steps', steps: [], status: 'active' });
    const id = goalsStore.getSnapshot()[0].id;
    undo = () => goalsStore.remove(id);
  } else if (dest === 'task') {
    tasksStore.saveTask({ title, notes: rest, priority: 0, repeat: 'none', done: false, completions: [] });
    const id = tasksStore.getTasks()[0].id;
    undo = () => tasksStore.removeTask(id);
  } else if (dest === 'decision') {
    decisionsStore.save({ question: title, context: rest, options: [newOption(), newOption()], reasoning: '', outcome: '', remind: false });
    const id = decisionsStore.getSnapshot()[0].id;
    undo = () => decisionsStore.remove(id);
  } else {
    const url = asUrl(item.text)!;
    linksStore.save({ url, title: titleFromUrl(url), description: '', tags: [], pinned: false });
    const id = linksStore.getSnapshot()[0].id;
    undo = () => linksStore.remove(id);
  }
  inboxStore.remove(item.id);
  toastUndo(dest === 'link' ? 'Saved as link' : `Moved to ${DESTINATIONS.find((d) => d.id === dest)!.label}`, () => {
    undo();
    inboxStore.restore(item);
  });
}

const centerOnFocus = (e: FocusEvent<HTMLElement>) => {
  const t = e.target as HTMLElement;
  setTimeout(() => t.scrollIntoView({ block: 'center', behavior: 'smooth' }), 250);
};

export default function InboxPage() {
  const navigate = useNavigate();
  const items = useInbox();
  const [draft, setDraft] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const [editText, setEditText] = useState('');

  const add = () => {
    if (!draft.trim()) return;
    inboxStore.add(draft);
    setDraft('');
  };
  const startEdit = (item: InboxItem) => {
    setEditing(item.id);
    setEditText(item.text);
  };
  const commitEdit = () => {
    if (editing) inboxStore.update(editing, editText);
    setEditing(null);
  };
  const remove = (item: InboxItem) => {
    inboxStore.remove(item.id);
    toastUndo('Removed from Inbox', () => inboxStore.restore(item));
  };

  return (
    <div className="home-bg relative mx-auto h-dvh max-w-[430px] overflow-hidden text-ink">
      <div className="relative h-full overflow-y-auto pb-[calc(112px+env(safe-area-inset-bottom))] [scrollbar-width:none]">
        <header className="grid grid-cols-[44px_1fr_44px] items-center gap-4 px-6 pt-6">
          <button onClick={() => navigate('/')} aria-label="Back to Home" className="flex size-11 shrink-0 items-center justify-center rounded-full border border-ink/10 bg-white shadow-sm">
            <ChevronLeft size={22} strokeWidth={2} />
          </button>
          <h1 className="text-center font-display text-title font-semibold tracking-[-0.8px]">Inbox</h1>
          <span />
        </header>

        <section className="flex flex-col gap-3 px-5 pt-6" onFocusCapture={centerOnFocus}>
          <div className="glass flex items-center gap-2 rounded-full py-1 pl-5 pr-1">
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && add()}
              enterKeyHint="send"
              autoCapitalize="sentences"
              placeholder="Capture a thought"
              aria-label="Capture a thought"
              className="h-12 min-w-0 grow bg-transparent text-base text-navy outline-none placeholder:text-navy/50"
            />
            <button onClick={add} disabled={!draft.trim()} aria-label="Add to Inbox" className="flex size-11 shrink-0 items-center justify-center rounded-full bg-navy text-white disabled:opacity-40">
              <Send size={17} strokeWidth={2} />
            </button>
          </div>

          {items.length === 0 && (
            <div className="glass flex items-center gap-3 rounded-[20px] px-3 py-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-b from-[#bcd2fa] to-[#9db9f2] shadow-[0_8px_18px_rgba(110,150,230,0.35)]">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden><path d="m5 12.5 4.5 4.5L19 7.5" stroke="#3f6fd6" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
              </span>
              <span className="flex flex-col">
                <span className="font-display text-[15px] font-semibold text-navy">Inbox is empty</span>
                <span className="text-[13px] text-navy/60">Capture anything above or from Home.</span>
              </span>
            </div>
          )}
          {items.map((item) => {
            const isLink = !!asUrl(item.text);
            return (
              <div key={item.id} className="glass rounded-[20px] p-4">
                <div className="mb-3 flex items-start gap-2">
                  {editing === item.id ? (
                    <textarea
                      autoFocus
                      rows={3}
                      value={editText}
                      onChange={(e) => setEditText(e.target.value)}
                      onBlur={commitEdit}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault();
                          (e.target as HTMLTextAreaElement).blur();
                        }
                        if (e.key === 'Escape') setEditing(null);
                      }}
                      enterKeyHint="done"
                      autoCapitalize="sentences"
                      aria-label="Edit capture"
                      className="min-w-0 grow resize-none rounded-xl bg-white/70 px-3 py-2 text-base font-semibold text-navy outline-none focus:ring-2 focus:ring-accent-strong/30"
                    />
                  ) : (
                    <button onClick={() => startEdit(item)} aria-label="Edit capture" className="min-h-11 min-w-0 grow text-left">
                      <span className="block whitespace-pre-wrap break-words text-sm font-semibold text-navy">{item.text}</span>
                    </button>
                  )}
                  <button aria-label="Delete" onClick={() => remove(item)} className="flex size-11 shrink-0 items-center justify-center rounded-full text-danger active:bg-ink/10">
                    <Trash2 size={16} strokeWidth={2} />
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {DESTINATIONS.filter((d) => d.id !== 'link' || isLink).map((d) => (
                    <button
                      key={d.id}
                      onClick={() => moveTo(item, d.id)}
                      style={{ background: `color-mix(in srgb, ${d.tint} 18%, white)`, color: d.fg }}
                      className="flex h-11 min-w-0 items-center justify-center gap-1 rounded-full text-xs font-semibold active:opacity-70"
                    >
                      <d.icon size={14} strokeWidth={2} className="shrink-0" />
                      <span className="truncate">{d.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </section>
      </div>
    </div>
  );
}
