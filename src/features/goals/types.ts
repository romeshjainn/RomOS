export type GoalArea = 'career' | 'financial' | 'learning' | 'health' | 'personal';
export type GoalStatus = 'active' | 'achieved' | 'paused';

export interface GoalStep {
  id: string;
  title: string;
  done: boolean;
}

export interface Goal {
  id: string;
  title: string;
  area: GoalArea;
  /** Why it matters — shown on the goal to keep you motivated. */
  why: string;
  /** "YYYY-MM-DD" */
  targetDate?: string;
  /** Track by steps (milestones), or by a number (₹5L saved, 12 books read…). */
  mode: 'steps' | 'number';
  steps: GoalStep[];
  target?: number;
  current?: number;
  start?: number;
  log?: { at: number; value: number; note?: string }[];
  /** e.g. "books", "km", "₹". */
  unit?: string;
  status: GoalStatus;
  achievedAt?: number;
  createdAt: number;
}
