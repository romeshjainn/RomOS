import { goalsStore } from '@/features/goals/data';
import { notesStore } from '@/features/notes/data';
import { tasksStore } from '@/features/tasks/data';
import { toast } from '@/components/common/Feedback';
import { ideasStore } from './data';
import type { Idea } from './types';

export type PromoteKind = 'task' | 'goal' | 'note';

export const PROMOTE_LABEL: Record<PromoteKind, string> = { task: 'Task', goal: 'Goal', note: 'Note' };
export const promotedRoute = (r: NonNullable<Idea['promotedTo']>) => `/${r.kind}s/${r.id}/edit`;

export function promotedExists(r: NonNullable<Idea['promotedTo']>) {
  if (r.kind === 'task') return tasksStore.getTasks().some((x) => x.id === r.id);
  if (r.kind === 'goal') return goalsStore.getSnapshot().some((x) => x.id === r.id);
  return notesStore.getSnapshot().some((x) => x.id === r.id);
}

export function promoteIdea(idea: Idea, kind: PromoteKind, navigate: (to: string) => void) {
  const title = idea.title.trim();
  const details = idea.details;
  let id: string;
  if (kind === 'task') {
    tasksStore.saveTask({ title, notes: details, priority: 0, repeat: 'none', done: false, completions: [] });
    id = tasksStore.getTasks()[0].id;
  } else if (kind === 'goal') {
    goalsStore.save({ title, area: 'personal', why: details, mode: 'steps', steps: [], status: 'active' });
    id = goalsStore.getSnapshot()[0].id;
  } else {
    notesStore.save({ kind: 'note', title, body: details, category: 'General', pinned: false });
    id = notesStore.getSnapshot()[0].id;
  }
  const ref = { kind, id };
  ideasStore.save({ ...idea, title, status: 'promoted', promotedTo: ref });
  toast(`Promoted to ${PROMOTE_LABEL[kind]}`, { actionLabel: 'Open', onAction: () => navigate(promotedRoute(ref)) });
  return ref;
}
