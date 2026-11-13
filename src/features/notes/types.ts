export type NoteKind = 'note' | 'journal' | 'snippet';

export interface Note {
  id: string;
  kind: NoteKind;
  title: string;
  /** Markdown for notes/journal, source code for snippets. */
  body: string;
  category: string;
  pinned: boolean;
  /** Journal only: "YYYY-MM-DD" and 1–5 mood. */
  date?: string;
  mood?: number;
  /** Snippet only. */
  language?: string;
  createdAt: number;
  updatedAt: number;
}

export const NOTE_CATEGORIES = ['General', 'Work', 'Personal'];
export const MOODS = ['😞', '😕', '😐', '🙂', '😄'];
export const MOOD_LABELS = ['Awful', 'Bad', 'Okay', 'Good', 'Great'];
export const LANGUAGES = ['JavaScript', 'TypeScript', 'Python', 'SQL', 'Shell', 'JSON', 'HTML/CSS', 'Other'];
