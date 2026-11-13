import { useSyncExternalStore } from 'react';
import { Briefcase, Clapperboard, Code, Ellipsis, Gamepad2, Landmark, Mail, ShoppingBag, Tag, Users } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { registerPersisted } from '@/services/persist';
import { vaultStore } from './vaultStore';

export type CategoryId = string;

export interface Category {
  id: CategoryId;
  label: string;
  icon: LucideIcon;
  bg: string;
  fg: string;
}

export const palette = [
  { bg: 'color-mix(in srgb, var(--color-mod-events) 15%, transparent)', fg: 'var(--color-mod-events)' },
  { bg: 'var(--color-accent-soft)', fg: 'var(--color-accent-strong)' },
  { bg: 'color-mix(in srgb, var(--color-mod-vault) 15%, transparent)', fg: 'var(--color-mod-vault)' },
  { bg: 'color-mix(in srgb, var(--color-ok) 15%, transparent)', fg: 'var(--color-ok-text)' },
  { bg: 'color-mix(in srgb, var(--color-warn) 20%, transparent)', fg: 'var(--color-warn-text)' },
  { bg: 'color-mix(in srgb, var(--color-mod-notes) 15%, transparent)', fg: 'var(--color-mod-notes)' },
  { bg: 'color-mix(in srgb, var(--color-mod-links) 15%, transparent)', fg: 'var(--color-mod-links)' },
  { bg: 'var(--color-elevated)', fg: 'var(--color-muted)' },
];

let categories: Category[] = [
  { id: 'social', label: 'Social', icon: Users, bg: 'color-mix(in srgb, var(--color-mod-events) 15%, transparent)', fg: 'var(--color-mod-events)' },
  { id: 'gaming', label: 'Gaming', icon: Gamepad2, bg: 'var(--color-accent-soft)', fg: 'var(--color-accent-strong)' },
  { id: 'work', label: 'Work', icon: Briefcase, bg: 'color-mix(in srgb, var(--color-mod-vault) 15%, transparent)', fg: 'var(--color-mod-vault)' },
  { id: 'finance', label: 'Finance', icon: Landmark, bg: 'color-mix(in srgb, var(--color-ok) 15%, transparent)', fg: 'var(--color-ok-text)' },
  { id: 'shopping', label: 'Shopping', icon: ShoppingBag, bg: 'color-mix(in srgb, var(--color-warn) 20%, transparent)', fg: 'var(--color-warn-text)' },
  { id: 'entertainment', label: 'Entertainment', icon: Clapperboard, bg: 'color-mix(in srgb, var(--color-mod-notes) 15%, transparent)', fg: 'var(--color-mod-notes)' },
  { id: 'dev', label: 'Dev & Tools', icon: Code, bg: 'color-mix(in srgb, var(--color-mod-links) 15%, transparent)', fg: 'var(--color-mod-links)' },
  { id: 'email', label: 'Email', icon: Mail, bg: 'color-mix(in srgb, var(--color-ok) 15%, transparent)', fg: 'var(--color-ok-text)' },
  { id: 'other', label: 'Other', icon: Ellipsis, bg: 'var(--color-elevated)', fg: 'var(--color-muted)' },
];

const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export const categoryStore = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  getSnapshot: () => categories,
  add(label: string, color: { bg: string; fg: string }) {
    const created: Category = { id: `custom-${crypto.randomUUID()}`, label, icon: Tag, ...color };
    categories = [...categories, created];
    emit();
    return created;
  },
  update(id: CategoryId, patch: Partial<Pick<Category, 'label' | 'bg' | 'fg'>>) {
    categories = categories.map((c) => (c.id === id ? { ...c, ...patch } : c));
    emit();
  },
  restore(category: Category, index: number) {
    if (categories.some((c) => c.id === category.id)) return;
    const next = [...categories];
    next.splice(Math.min(index, next.length), 0, category);
    categories = next;
    emit();
  },
  remove(id: CategoryId) {
    categories = categories.filter((c) => c.id !== id);
    emit();
    vaultStore.clearCategory(id);
  },
};

const defaultIcons = new Map(categories.map((c) => [c.id, c.icon]));

registerPersisted('vault-labels', {
  get: () => categories.map(({ id, label, bg, fg }) => ({ id, label, bg, fg })),
  set: (v: unknown) => {
    if (!Array.isArray(v)) return;
    categories = (v as Omit<Category, 'icon'>[]).map((c) => ({ ...c, icon: defaultIcons.get(c.id) ?? Tag }));
    emit();
  },
  subscribe: (l) => {
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  },
});

export const useCategories = () => useSyncExternalStore(categoryStore.subscribe, categoryStore.getSnapshot);

export const categoryById = (id?: CategoryId) => categories.find((c) => c.id === id);
