import { registerPersisted } from '@/services/persist';
import { useSyncExternalStore } from 'react';
import type { FocusEvent } from 'react';
import type { Decision, DecisionOption, Idea } from './types';

const DAY = 86_400_000;
const startOfToday = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};
export const todayISO = () => iso(0);
function iso(n: number) {
  const d = new Date(startOfToday().getTime() + n * DAY);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
const fromISO = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};
export const formatDate = (s: string) => fromISO(s).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
export function relativeDay(s: string) {
  const n = Math.round((fromISO(s).getTime() - startOfToday().getTime()) / DAY);
  return n === 0 ? 'today' : n === 1 ? 'tomorrow' : n === -1 ? 'yesterday' : n > 0 ? `in ${n} days` : `${-n} days ago`;
}

export const allTags = (ideas: Idea[]) => [...new Set(ideas.flatMap((i) => i.tags))].sort();

const has = (q: string, vals: (string | undefined)[]) => vals.some((v) => v?.toLowerCase().includes(q));
export function searchIdeas(list: Idea[], q: string) {
  const n = q.trim().toLowerCase();
  return n ? list.filter((i) => has(n, [i.title, i.details, i.status, ...i.tags])) : list;
}
export function searchDecisions(list: Decision[], q: string) {
  const n = q.trim().toLowerCase();
  return n ? list.filter((d) => has(n, [d.question, d.context, d.reasoning, d.outcome, ...d.options.map((o) => o.name)])) : list;
}

export type DecisionState = 'open' | 'review' | 'decided' | 'closed';
/** open = no choice yet · review = review date reached, no outcome · decided · closed = outcome recorded. */
export function decisionState(d: Decision): DecisionState {
  if (!d.chosenId) return 'open';
  if (d.outcome || d.verdict) return 'closed';
  if (d.reviewOn && fromISO(d.reviewOn) <= startOfToday()) return 'review';
  return 'decided';
}
export const chosenOption = (d: Decision) => d.options.find((o) => o.id === d.chosenId);
export const markdownToPlain = (s: string) => s.replace(/[*_`#>]/g, '').replace(/^\s*[-•]\s*/gm, '').replace(/\n+/g, ' ').trim();
export const optionLines = (s: string) => s.split('\n').map((l) => l.replace(/^[-•*]\s*/, '').trim()).filter(Boolean);
export const optionValue = (o: DecisionOption) => (o.score ?? 0) * 10 + optionLines(o.pros).length - optionLines(o.cons).length;
export function decisionLeader(d: Decision): DecisionOption | undefined {
  const named = d.options.filter((o) => o.name.trim());
  if (named.length < 2) return undefined;
  const ranked = [...named].sort((a, b) => optionValue(b) - optionValue(a));
  return optionValue(ranked[0]) > optionValue(ranked[1]) && optionValue(ranked[0]) > 0 ? ranked[0] : undefined;
}
export function decisionBalance(d: Decision) {
  const src = chosenOption(d) ? [chosenOption(d)!] : d.options;
  return { pros: src.reduce((n, o) => n + optionLines(o.pros).length, 0), cons: src.reduce((n, o) => n + optionLines(o.cons).length, 0) };
}

export type IdeaSort = 'rating' | 'newest' | 'updated';
let ideaSort: IdeaSort = (() => {
  try {
    const v = localStorage.getItem('romos.ideas.sort');
    return v === 'newest' || v === 'updated' ? v : 'rating';
  } catch {
    return 'rating';
  }
})();
export const getIdeaSort = () => ideaSort;
export function setIdeaSort(v: IdeaSort) {
  ideaSort = v;
  try {
    localStorage.setItem('romos.ideas.sort', v);
  } catch {
    /* unavailable */
  }
}
export const sortIdeas = (list: Idea[], sort: IdeaSort) =>
  [...list].sort((a, b) => (sort === 'newest' ? b.createdAt - a.createdAt : sort === 'updated' ? b.updatedAt - a.updatedAt : b.rating - a.rating || b.updatedAt - a.updatedAt));

export const centerOnFocus = (e: FocusEvent<HTMLElement>) => {
  const t = e.target as HTMLElement;
  if (t.matches('input,textarea')) setTimeout(() => t.scrollIntoView({ block: 'center', behavior: 'smooth' }), 250);
};

export const newOption = (): DecisionOption => ({ id: crypto.randomUUID(), name: '', pros: '', cons: '' });


let ideas: Idea[] = [];


let decisions: Decision[] = [];

const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

type Draft<T> = Omit<T, 'id' | 'createdAt' | 'updatedAt'> & { id?: string; createdAt?: number; updatedAt?: number };

export const ideasStore = {
  subscribe,
  getSnapshot: () => ideas,
  save(i: Draft<Idea>) {
    if (i.id && ideas.some((x) => x.id === i.id)) ideas = ideas.map((x) => (x.id === i.id ? ({ ...x, ...i, updatedAt: Date.now() } as Idea) : x));
    else ideas = [{ ...i, id: crypto.randomUUID(), createdAt: Date.now(), updatedAt: Date.now() }, ...ideas];
    emit();
  },
  remove(id: string) {
    ideas = ideas.filter((x) => x.id !== id);
    emit();
  },
  restore(i: Idea) {
    if (ideas.some((x) => x.id === i.id)) return;
    ideas = [i, ...ideas];
    emit();
  },
};

export const decisionsStore = {
  subscribe,
  getSnapshot: () => decisions,
  save(d: Draft<Decision>) {
    if (d.id && decisions.some((x) => x.id === d.id)) decisions = decisions.map((x) => (x.id === d.id ? ({ ...x, ...d, updatedAt: Date.now() } as Decision) : x));
    else decisions = [{ ...d, id: crypto.randomUUID(), createdAt: Date.now(), updatedAt: Date.now() }, ...decisions];
    emit();
  },
  remove(id: string) {
    decisions = decisions.filter((x) => x.id !== id);
    emit();
  },
  restore(d: Decision) {
    if (decisions.some((x) => x.id === d.id)) return;
    decisions = [d, ...decisions];
    emit();
  },
};

export const useIdeas = () => useSyncExternalStore(subscribe, ideasStore.getSnapshot);
export const useDecisions = () => useSyncExternalStore(subscribe, decisionsStore.getSnapshot);

registerPersisted('ideas', { get: () => ideas, set: (v: Idea[]) => { ideas = v; emit(); }, subscribe: subscribe });
registerPersisted('decisions', { get: () => decisions, set: (v: Decision[]) => { decisions = v; emit(); }, subscribe: subscribe });
