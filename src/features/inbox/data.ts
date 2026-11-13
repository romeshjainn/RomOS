import { registerPersisted } from '@/services/persist';
import { useSyncExternalStore } from 'react';

export interface InboxItem {
  id: string;
  text: string;
  createdAt: number;
}

let items: InboxItem[] = [];

const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

export const inboxStore = {
  subscribe,
  getSnapshot: () => items,
  add(text: string) {
    const t = text.trim();
    if (!t) return;
    items = [{ id: crypto.randomUUID(), text: t, createdAt: Date.now() }, ...items];
    emit();
  },
  update(id: string, text: string) {
    const t = text.trim();
    if (!t) return;
    items = items.map((x) => (x.id === id ? { ...x, text: t } : x));
    emit();
  },
  restore(item: InboxItem) {
    if (items.some((x) => x.id === item.id)) return;
    items = [...items, item].sort((a, b) => b.createdAt - a.createdAt);
    emit();
  },
  remove(id: string) {
    items = items.filter((x) => x.id !== id);
    emit();
  },
};

export function splitCapture(text: string) {
  const lines = text.trim().split('\n');
  let first = (lines.shift() ?? '').trim();
  let carry = '';
  if (first.length > 80) {
    const cut = first.lastIndexOf(' ', 80);
    const at = cut > 20 ? cut : 80;
    carry = first.slice(at).trim();
    first = first.slice(0, at).trim();
  }
  const rest = [carry, ...lines].join('\n').trim();
  return { title: first, rest };
}

export const useInbox = () => useSyncExternalStore(inboxStore.subscribe, inboxStore.getSnapshot);

registerPersisted('inbox', { get: () => items, set: (v: InboxItem[]) => { items = v; emit(); }, subscribe });
