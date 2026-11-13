import { registerPersisted } from '@/services/persist';
import { useSyncExternalStore } from 'react';
import type { Priority, Project, Repeat, SortMode, Task } from './types';

const DAY = 86_400_000;
const startOfToday = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};
const toISO = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const fromISO = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
export const addMonths = (d: Date, n: number) => {
  const last = new Date(d.getFullYear(), d.getMonth() + n + 1, 0);
  return new Date(last.getFullYear(), last.getMonth(), Math.min(d.getDate(), last.getDate()));
};
const addYears = (d: Date, n: number) => addMonths(d, n * 12);
const diffDays = (from: Date, to: Date) => Math.round((to.getTime() - from.getTime()) / DAY);
export const isoIn = (n: number) => toISO(addDays(startOfToday(), n));

export function relativeDay(iso: string): string {
  const n = diffDays(startOfToday(), fromISO(iso));
  if (n === 0) return 'Today';
  if (n === 1) return 'Tomorrow';
  if (n === -1) return 'Yesterday';
  const d = fromISO(iso);
  if (n > 1 && n < 7) return d.toLocaleDateString(undefined, { weekday: 'long' });
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', ...(d.getFullYear() !== new Date().getFullYear() ? { year: 'numeric' } : {}) });
}

export function formatTime(hhmm: string): string {
  const [h, m] = hhmm.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
}

/** Next due date for a repeating task, always moved past today so it never stays overdue. */
export function nextDue(due: string, repeat: Repeat): string {
  const step = (d: Date) => (repeat === 'daily' ? addDays(d, 1) : repeat === 'weekly' ? addDays(d, 7) : repeat === 'monthly' ? addMonths(d, 1) : addYears(d, 1));
  const now = startOfToday();
  let d = step(fromISO(due));
  while (diffDays(now, d) <= 0 && repeat !== 'none') d = step(d);
  return toISO(d);
}

export type Bucket = 'overdue' | 'today' | 'tomorrow' | 'week' | 'nextweek' | 'later' | 'nodate';
export const BUCKET_LABEL: Record<Bucket, string> = { overdue: 'Overdue', today: 'Today', tomorrow: 'Tomorrow', week: 'This week', nextweek: 'Next week', later: 'Later', nodate: 'No date' };

export function bucketOf(t: Task): Bucket {
  if (!t.due) return 'nodate';
  const n = diffDays(startOfToday(), fromISO(t.due));
  if (n === 0 && t.time && !t.done) {
    const [h, m] = t.time.split(':').map(Number);
    const now = new Date();
    if (h * 60 + m < now.getHours() * 60 + now.getMinutes()) return 'overdue';
  }
  return n < 0 ? 'overdue' : n === 0 ? 'today' : n === 1 ? 'tomorrow' : n < 7 ? 'week' : n < 14 ? 'nextweek' : 'later';
}

export const isOverdue = (t: Task) => !t.done && bucketOf(t) === 'overdue';

/** Earliest due first (undated last), then time, higher priority, oldest. */
export function sortTasks(list: Task[], mode: SortMode = 'due'): Task[] {
  const byDue = (a: Task, b: Task) => (a.due ?? '9999').localeCompare(b.due ?? '9999') || (a.time ?? '99').localeCompare(b.time ?? '99');
  return [...list].sort((a, b) =>
    mode === 'priority'
      ? b.priority - a.priority || byDue(a, b) || a.createdAt - b.createdAt
      : mode === 'created'
        ? b.createdAt - a.createdAt
        : byDue(a, b) || b.priority - a.priority || a.createdAt - b.createdAt,
  );
}

export function groupByBucket(list: Task[], mode: SortMode = 'due'): { bucket: Bucket; tasks: Task[] }[] {
  const order: Bucket[] = ['overdue', 'today', 'tomorrow', 'week', 'nextweek', 'later', 'nodate'];
  const sorted = sortTasks(list, mode);
  return order.map((bucket) => ({ bucket, tasks: sorted.filter((t) => bucketOf(t) === bucket) })).filter((g) => g.tasks.length);
}

export function searchTasks(list: Task[], q: string, projects: Project[]): Task[] {
  const n = q.trim().toLowerCase();
  if (!n) return list;
  return list.filter((t) => [t.title, t.notes, projects.find((p) => p.id === t.projectId)?.name].some((v) => v?.toLowerCase().includes(n)));
}

export function projectProgress(projectId: string, tasks: Task[]) {
  const all = tasks.filter((t) => t.projectId === projectId);
  const mine = all.filter((t) => t.repeat === 'none' || t.done);
  const done = mine.filter((t) => t.done).length;
  const overdue = all.filter(isOverdue).length;
  return { total: mine.length, done, open: mine.length - done, overdue };
}


let projects: Project[] = [];

let tasks: Task[] = [];

const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

export const tasksStore = {
  subscribe,
  getTasks: () => tasks,
  getProjects: () => projects,
  saveTask(task: Omit<Task, 'id' | 'createdAt'> & { id?: string; createdAt?: number }) {
    if (task.id && tasks.some((x) => x.id === task.id)) tasks = tasks.map((x) => (x.id === task.id ? ({ ...x, ...task } as Task) : x));
    else tasks = [{ ...task, id: crypto.randomUUID(), createdAt: Date.now() }, ...tasks];
    emit();
  },
  removeTask(id: string) {
    tasks = tasks.filter((x) => x.id !== id);
    emit();
  },
  restoreTask(task: Task) {
    if (tasks.some((x) => x.id === task.id)) return;
    tasks = [task, ...tasks];
    emit();
  },
  complete(task: Task) {
    const completions = [...(task.completions ?? []), Date.now()].slice(-100);
    tasks = tasks.map((x) =>
      x.id !== task.id ? x : task.repeat !== 'none' && task.due ? { ...x, due: nextDue(task.due, task.repeat), prevDue: task.due, completions } : { ...x, done: true, completedAt: Date.now(), completions },
    );
    emit();
  },
  reopen(task: Task) {
    tasks = tasks.map((x) => (x.id === task.id ? { ...x, done: false, completedAt: undefined, due: x.prevDue ?? x.due, prevDue: undefined, completions: (x.completions ?? []).slice(0, -1) } : x));
    emit();
  },
  saveProject(p: Omit<Project, 'id'> & { id?: string }): Project {
    if (p.id && projects.some((x) => x.id === p.id)) {
      projects = projects.map((x) => (x.id === p.id ? ({ ...x, ...p } as Project) : x));
      emit();
      return projects.find((x) => x.id === p.id)!;
    }
    const created = { ...p, id: crypto.randomUUID() } as Project;
    projects = [...projects, created];
    emit();
    return created;
  },
  /** Tasks keep existing and move to the Inbox. */
  removeProject(id: string) {
    tasks = tasks.map((x) => (x.projectId === id ? { ...x, projectId: undefined } : x));
    projects = projects.filter((p) => p.id !== id);
    emit();
  },
  restoreProject(project: Project, taskIds: string[]) {
    if (!projects.some((p) => p.id === project.id)) projects = [...projects, project];
    const ids = new Set(taskIds);
    tasks = tasks.map((x) => (ids.has(x.id) ? { ...x, projectId: project.id } : x));
    emit();
  },
};

export const useTasks = () => useSyncExternalStore(subscribe, tasksStore.getTasks);
export const useProjects = () => useSyncExternalStore(subscribe, tasksStore.getProjects);
export type { Priority };

registerPersisted('tasks', { get: () => tasks, set: (v: Task[]) => { tasks = v.map((t) => ({ ...t, completions: t.completions ?? [] })); emit(); }, subscribe: subscribe });
registerPersisted('projects', { get: () => projects, set: (v: Project[]) => { projects = v; emit(); }, subscribe: subscribe });
