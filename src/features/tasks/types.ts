/** 0 = none, 1 = low, 2 = medium, 3 = high. */
export type Priority = 0 | 1 | 2 | 3;
export type Repeat = 'none' | 'daily' | 'weekly' | 'monthly' | 'yearly';

export interface Task {
  id: string;
  title: string;
  notes: string;
  /** No project = Inbox. */
  projectId?: string;
  priority: Priority;
  /** "YYYY-MM-DD" */
  due?: string;
  /** "HH:MM", only with a due date. */
  time?: string;
  repeat: Repeat;
  done: boolean;
  completedAt?: number;
  /** Every time it was ticked off (repeating tasks never become `done`). */
  completions: number[];
  createdAt: number;
  subtasks?: Subtask[];
  prevDue?: string;
}

export interface Subtask {
  id: string;
  title: string;
  done: boolean;
}

export type SortMode = 'due' | 'priority' | 'created';

export interface Project {
  id: string;
  name: string;
  color: string;
}

export const PRIORITIES: { id: Priority; label: string }[] = [
  { id: 0, label: 'None' },
  { id: 1, label: 'Low' },
  { id: 2, label: 'Medium' },
  { id: 3, label: 'High' },
];

export const REPEATS: { id: Repeat; label: string }[] = [
  { id: 'none', label: 'Never' },
  { id: 'daily', label: 'Daily' },
  { id: 'weekly', label: 'Weekly' },
  { id: 'monthly', label: 'Monthly' },
  { id: 'yearly', label: 'Yearly' },
];

export const PROJECT_COLORS = ['#6a5fe0', '#4fa9ec', '#2fb47f', '#f08a3c', '#e6574c', '#e0536f', '#c9a227', '#1b1b1f'];
