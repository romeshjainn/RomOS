import { registerPersisted } from '@/services/persist';
import { useSyncExternalStore } from 'react';
import { BookOpen, Briefcase, HeartPulse, IndianRupee, Sparkles } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { Goal, GoalArea, GoalStep } from './types';

export const AREAS: Record<GoalArea, { label: string; icon: LucideIcon; bg: string; fg: string }> = {
  career: { label: 'Career', icon: Briefcase, bg: 'var(--color-accent-soft)', fg: 'var(--color-accent-strong)' },
  financial: { label: 'Financial', icon: IndianRupee, bg: 'color-mix(in srgb, var(--color-mod-money) 15%, transparent)', fg: 'var(--color-mod-money)' },
  learning: { label: 'Learning', icon: BookOpen, bg: 'color-mix(in srgb, var(--color-mod-tasks) 15%, transparent)', fg: 'var(--color-mod-tasks)' },
  health: { label: 'Health', icon: HeartPulse, bg: 'color-mix(in srgb, var(--color-mod-events) 15%, transparent)', fg: 'var(--color-mod-events)' },
  personal: { label: 'Personal', icon: Sparkles, bg: 'color-mix(in srgb, var(--color-mod-notes) 15%, transparent)', fg: 'var(--color-mod-notes)' },
};
export const AREA_ORDER: GoalArea[] = ['career', 'financial', 'learning', 'health', 'personal'];

const DAY = 86_400_000;
const startOfToday = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};
const fromISO = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};

export const formatDate = (s: string) => fromISO(s).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
export const daysLeft = (g: Goal) => (g.targetDate ? Math.round((fromISO(g.targetDate).getTime() - startOfToday().getTime()) / DAY) : undefined);

export function dueLabel(n: number) {
  if (n < 0) return `${-n}d overdue`;
  if (n === 0) return 'due today';
  if (n === 1) return 'due tomorrow';
  if (n < 14) return `${n}d left`;
  if (n < 60) return `${Math.round(n / 7)} wk left`;
  return `${Math.round(n / 30)} mo left`;
}

const CURRENCIES = ['₹', '$', '€', '£'];
export const isCurrency = (u?: string) => !!u && CURRENCIES.includes(u);
export const isCountdown = (g: Goal) => g.mode === 'number' && g.start !== undefined && g.target !== undefined && g.start > g.target;

export function formatValue(g: Goal, v: number) {
  const n = v.toLocaleString(undefined, { maximumFractionDigits: 2 });
  if (isCurrency(g.unit)) return `${g.unit}${n}`;
  return g.unit ? `${n} ${g.unit}` : n;
}

export function reached(g: Goal): boolean {
  if (g.mode !== 'number') return g.steps.length > 0 && g.steps.every((s) => s.done);
  if (!((g.target ?? 0) > 0)) return false;
  const c = g.current ?? (isCountdown(g) ? g.start! : 0);
  return isCountdown(g) ? c <= g.target! : c >= g.target!;
}

/** 0–1 progress from steps or the number. Achieved goals are always 1. */
export function progress(g: Goal): number {
  if (g.status === 'achieved') return 1;
  if (g.mode === 'number') {
    if (!g.target) return 0;
    if (isCountdown(g)) return Math.max(0, Math.min(1, (g.start! - (g.current ?? g.start!)) / (g.start! - g.target)));
    return Math.max(0, Math.min(1, (g.current ?? 0) / g.target));
  }
  return g.steps.length ? g.steps.filter((s) => s.done).length / g.steps.length : 0;
}

/** "12 of 24 books" / "3 of 5 steps". */
export function progressText(g: Goal): string {
  if (g.mode === 'number') {
    const n = (v: number) => v.toLocaleString(undefined, { maximumFractionDigits: 2 });
    const c = g.current ?? (isCountdown(g) ? g.start! : 0);
    if (isCountdown(g)) return `${formatValue(g, c)} → ${formatValue(g, g.target ?? 0)}`;
    return isCurrency(g.unit) ? `${formatValue(g, c)} of ${formatValue(g, g.target ?? 0)}` : `${n(c)} of ${n(g.target ?? 0)}${g.unit ? ` ${g.unit}` : ''}`;
  }
  return `${g.steps.filter((s) => s.done).length} of ${g.steps.length} steps`;
}

export interface Pace {
  state: 'ahead' | 'on' | 'behind';
  label: string;
  needs?: string;
}

export function pace(g: Goal): Pace | undefined {
  if (g.status !== 'active' || !g.targetDate) return undefined;
  const p = progress(g);
  if (p <= 0 || p >= 1) return undefined;
  const end = fromISO(g.targetDate).getTime() + DAY;
  const total = end - g.createdAt;
  if (total <= 0) return undefined;
  const expected = Math.max(0, Math.min(1, (Date.now() - g.createdAt) / total));
  const diff = p - expected;
  const left = daysLeft(g) ?? 0;
  const state: Pace['state'] = left < 0 ? 'behind' : diff > 0.1 ? 'ahead' : diff < -0.1 ? 'behind' : 'on';
  const label = state === 'ahead' ? 'Ahead' : state === 'behind' ? 'Behind' : 'On track';
  let needs: string | undefined;
  if (g.mode === 'number' && left >= 0) {
    const c = g.current ?? (isCountdown(g) ? g.start! : 0);
    const remaining = isCountdown(g) ? c - (g.target ?? 0) : (g.target ?? 0) - c;
    if (remaining > 0) needs = `needs ${formatValue(g, Math.round((remaining / (Math.max(left, 1) / 7)) * 10) / 10)} per week`;
  }
  return { state, label, needs };
}

export const paceTone = (s: Pace['state']) => (s === 'ahead' ? 'bg-ok/15 text-ok-text' : s === 'behind' ? 'bg-warn/15 text-warn-text' : 'bg-accent-soft text-accent-strong');

export function goalCounts(list: Goal[]) {
  const year = new Date().getFullYear();
  const achieved = list.filter((g) => g.status === 'achieved');
  return {
    active: list.filter((g) => g.status === 'active').length,
    paused: list.filter((g) => g.status === 'paused').length,
    achieved: achieved.length,
    achievedThisYear: achieved.filter((g) => new Date(g.achievedAt ?? g.createdAt).getFullYear() === year).length,
  };
}

export const appendLog = (g: Goal, value: number, note?: string): Goal => ({ ...g, log: [...(g.log ?? []), { at: Date.now(), value, ...(note?.trim() ? { note: note.trim() } : {}) }].slice(-100) });

export const nextStep = (g: Goal) => g.steps.find((s) => !s.done);

/** Auto-mark achieved when a number goal reaches its target or the last step is ticked. */
export function withAutoStatus(g: Goal): Goal {
  const done = reached(g);
  if (done && g.status === 'active') return { ...g, status: 'achieved', achievedAt: Date.now() };
  const hasTrack = g.mode === 'number' ? (g.target ?? 0) > 0 : g.steps.length > 0;
  if (!done && hasTrack && g.status === 'achieved') return { ...g, status: 'active', achievedAt: undefined };
  return g;
}

export function searchGoals(list: Goal[], q: string): Goal[] {
  const n = q.trim().toLowerCase();
  if (!n) return list;
  return list.filter((g) => [g.title, g.why, AREAS[g.area].label, g.unit].some((v) => v?.toLowerCase().includes(n)));
}

export const newStep = (title: string): GoalStep => ({ id: crypto.randomUUID(), title, done: false });


let goals: Goal[] = [];

const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export const goalsStore = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  getSnapshot: () => goals,
  save(goal: Omit<Goal, 'id' | 'createdAt'> & { id?: string; createdAt?: number }) {
    const next = withAutoStatus(goal as Goal);
    if (next.id && goals.some((g) => g.id === next.id)) goals = goals.map((g) => (g.id === next.id ? next : g));
    else goals = [{ ...next, id: crypto.randomUUID(), createdAt: Date.now() }, ...goals];
    emit();
  },
  setStatus(id: string, status: Goal['status']) {
    goals = goals.map((g) => {
      if (g.id !== id) return g;
      const next = { ...g, status, achievedAt: status === 'achieved' ? Date.now() : undefined };
      if (status !== 'achieved') return next;
      if (g.mode === 'number' && (g.target ?? 0) > 0) return { ...next, current: isCountdown(g) ? Math.min(g.current ?? g.start!, g.target!) : Math.max(g.current ?? 0, g.target ?? 0) };
      return { ...next, steps: g.steps.map((s) => ({ ...s, done: true })) };
    });
    emit();
  },
  restore(goal: Goal) {
    goals = goals.some((g) => g.id === goal.id) ? goals.map((g) => (g.id === goal.id ? goal : g)) : [goal, ...goals];
    emit();
  },
  remove(id: string) {
    goals = goals.filter((g) => g.id !== id);
    emit();
  },
};

export const useGoals = () => useSyncExternalStore(goalsStore.subscribe, goalsStore.getSnapshot);

registerPersisted('goals', { get: () => goals, set: (v: Goal[]) => { goals = v; emit(); }, subscribe: goalsStore.subscribe });
