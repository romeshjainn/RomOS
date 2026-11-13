import { useState } from 'react';
import { SwipeRow } from '@/components/common/SwipeRow';
import { useDragDismiss } from '@/hooks/useDragDismiss';
import { Code2, MoreVertical, Pin, PinOff, StickyNote, Trash2 } from 'lucide-react';
import { formatDate, fromISODate, kindOf, markdownToPlain, notesStore } from '../data';
import { MOODS, type Note } from '../types';
import { deleteNoteWithUndo } from '../utils/actions';

/** One row in a notes list, styled by type. */
export function NoteRow({ note, onOpen, first, showKind }: { note: Note; onOpen: () => void; first?: boolean; showKind?: boolean }) {
  const [menu, setMenu] = useState(false);
  const { panel, backdrop, grab } = useDragDismiss(() => setMenu(false));
  const kind = kindOf(note);
  const pinnable = kind !== 'journal';
  const pinned = pinnable && note.pinned;
  const leading =
    kind === 'journal' ? (
      <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-mod-notes/15 text-xl">{note.mood ? MOODS[note.mood - 1] : '📔'}</span>
    ) : kind === 'snippet' ? (
      <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-ok/15 text-ok-text"><Code2 size={22} strokeWidth={2} /></span>
    ) : (
      <span className={`flex size-11 shrink-0 items-center justify-center rounded-2xl ${pinned ? 'bg-mod-ideas/15 text-mod-ideas' : 'bg-mod-notes/15 text-mod-notes'}`}>
        {pinned ? <Pin size={22} strokeWidth={2} /> : <StickyNote size={22} strokeWidth={2} />}
      </span>
    );
  const title = kind === 'journal' && note.date ? formatDate(fromISODate(note.date), true) : note.title;
  const preview = kind === 'snippet' ? note.body.split('\n').slice(0, 2).join(' ') || 'Empty' : markdownToPlain(note.body).trim().replace(/\s+/g, ' ') || 'No content';
  const tag = showKind && kind === 'journal' ? 'Journal' : showKind && kind === 'snippet' ? `Code${note.language ? ` · ${note.language}` : ''}` : kind === 'snippet' ? note.language : kind === 'note' ? note.category : undefined;

  return (
    <SwipeRow
      leading={pinnable ? { label: note.pinned ? 'Unpin' : 'Pin', icon: note.pinned ? <PinOff size={20} strokeWidth={2} /> : <Pin size={20} strokeWidth={2} />, className: 'bg-mod-ideas text-white', onAction: () => notesStore.setPinned(note.id, !note.pinned), fullSwipe: true } : undefined}
      trailing={{ label: 'Delete', icon: <Trash2 size={20} strokeWidth={2} />, className: 'bg-danger text-white', onAction: () => void deleteNoteWithUndo(note) }}
    >
    <div className={`flex min-h-[72px] w-full items-center ${first ? '' : 'border-t border-ink/10'}`}>
      <button onClick={onOpen} className="flex min-w-0 grow items-center gap-3 py-3 text-left">
        {leading}
        <span className="flex min-w-0 grow flex-col gap-0.5">
          <span className="flex items-center gap-1.5">
            <span className="truncate text-base font-semibold leading-5">{title}</span>
            {pinned && kind !== 'note' && <Pin size={13} strokeWidth={2} fill="currentColor" className="shrink-0 text-mod-ideas" />}
          </span>
          <span className={`truncate text-sm leading-5 text-ink/70 ${kind === 'snippet' ? 'font-mono text-xs' : ''}`}>{preview}</span>
        </span>
        {tag && <span className="max-w-[40%] shrink-0 truncate rounded-full bg-canvas px-2.5 py-1 text-xs font-semibold text-ink/70">{tag}</span>}
      </button>
      <button onClick={() => setMenu(true)} aria-label={`Actions for ${title}`} className="-mr-2 flex size-11 shrink-0 items-center justify-center rounded-full text-ink/70">
        <MoreVertical size={20} strokeWidth={2} />
      </button>

      {menu && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center" role="dialog" aria-modal="true" aria-label="Note actions">
          <div ref={backdrop} onClick={() => setMenu(false)} className="absolute inset-0 bg-ink/30 backdrop-blur-[2px]" />
          <div ref={panel} className="relative w-full max-w-[430px] rounded-t-xl bg-white px-6 pb-[calc(24px+env(safe-area-inset-bottom))] pt-3 shadow-card">
            <div {...grab} className="-mx-6 -mt-3 cursor-grab px-6 pb-1 pt-3">
              <div className="mx-auto h-1 w-10 rounded-full bg-ink/15" />
            </div>
            <h2 className="truncate pb-2 pt-4 font-display text-lg font-semibold">{title}</h2>
            {pinnable && (
              <button onClick={() => { notesStore.setPinned(note.id, !note.pinned); setMenu(false); }} className="flex h-14 w-full items-center gap-3 text-left text-base font-semibold">
                {note.pinned ? <PinOff size={20} strokeWidth={2} /> : <Pin size={20} strokeWidth={2} />}
                {note.pinned ? 'Unpin' : 'Pin to top'}
              </button>
            )}
            <button onClick={() => { setMenu(false); void deleteNoteWithUndo(note); }} className="flex h-14 w-full items-center gap-3 text-left text-base font-semibold text-danger">
              <Trash2 size={20} strokeWidth={2} /> Delete
            </button>
            <button onClick={() => setMenu(false)} className="mt-2 flex h-12 w-full items-center justify-center rounded-full bg-canvas text-sm font-semibold text-ink">Cancel</button>
          </div>
        </div>
      )}
    </div>
    </SwipeRow>
  );
}
