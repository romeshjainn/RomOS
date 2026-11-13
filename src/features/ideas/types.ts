export type IdeaStatus = 'new' | 'exploring' | 'parked' | 'promoted';

export interface Idea {
  id: string;
  title: string;
  details: string;
  tags: string[];
  status: IdeaStatus;
  promotedTo?: { kind: 'task' | 'goal' | 'note'; id: string };
  /** 0–5 stars. */
  rating: number;
  createdAt: number;
  updatedAt: number;
}

export interface DecisionOption {
  id: string;
  name: string;
  pros: string;
  cons: string;
  score?: number;
}

export interface Decision {
  id: string;
  question: string;
  context: string;
  options: DecisionOption[];
  chosenId?: string;
  reasoning: string;
  /** "YYYY-MM-DD" */
  decidedOn?: string;
  reviewOn?: string;
  outcome: string;
  verdict?: 'good' | 'mixed' | 'bad';
  remind: boolean;
  createdAt: number;
  updatedAt: number;
}

export const IDEA_STATUSES: { id: IdeaStatus; label: string; bg: string; fg: string }[] = [
  { id: 'new', label: 'New', bg: 'color-mix(in srgb, var(--color-accent-strong) 15%, transparent)', fg: 'var(--color-accent-strong)' },
  { id: 'exploring', label: 'Exploring', bg: 'color-mix(in srgb, var(--color-mod-ideas) 15%, transparent)', fg: 'var(--color-mod-ideas)' },
  { id: 'parked', label: 'Parked', bg: 'var(--color-elevated)', fg: 'var(--color-muted)' },
  { id: 'promoted', label: 'Promoted', bg: 'color-mix(in srgb, var(--color-ok) 15%, transparent)', fg: 'var(--color-ok-text)' },
];
export const statusMeta = (s: IdeaStatus) => IDEA_STATUSES.find((x) => x.id === s)!;
