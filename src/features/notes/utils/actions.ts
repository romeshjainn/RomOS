import { confirmSheet, toastUndo } from '@/components/common/Feedback';
import { kindOf, notesStore } from '../data';
import type { Note } from '../types';

const NAMES = { note: 'note', journal: 'journal entry', snippet: 'snippet' } as const;

export async function deleteNoteWithUndo(note: Note, after?: () => void) {
  const name = NAMES[kindOf(note)];
  const ok = await confirmSheet({ title: `Delete this ${name}?`, message: 'You can undo this right after.', confirmLabel: 'Delete', danger: true });
  if (!ok) return false;
  const snapshot = note;
  notesStore.remove(note.id);
  after?.();
  toastUndo(`${name[0].toUpperCase()}${name.slice(1)} deleted`, () => notesStore.restore(snapshot));
  return true;
}
