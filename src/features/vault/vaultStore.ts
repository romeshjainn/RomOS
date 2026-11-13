import { registerBackup } from '@/features/backup/backupStore';
import { toast } from '@/components/common/Feedback';
import { deleteFile } from '@/services/fileStore';
import { decryptText, encryptText, getSessionKey } from '@/services/crypto';
import { useSyncExternalStore } from 'react';
import type { Login } from './types';

const STORAGE_KEY = 'romos.data.vault';

let logins: Login[] = [];
let unlocked = false;
let cipher: string | undefined;
try {
  cipher = localStorage.getItem(STORAGE_KEY) ?? undefined;
} catch {
  /* storage unavailable */
}

const listeners = new Set<() => void>();
const cipherListeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

let writing: Promise<void> = Promise.resolve();
const persist = () => {
  const key = getSessionKey();
  if (!unlocked || !key) return;
  const snapshot = JSON.stringify(logins);
  writing = writing.then(async () => {
    try {
      cipher = await encryptText(key, snapshot);
      localStorage.setItem(STORAGE_KEY, cipher);
      cipherListeners.forEach((l) => l());
    } catch {
      toast("Couldn't save your vault changes");
    }
  });
};

const dropCodes = (before: Login | undefined, after?: Login) => {
  const keep = new Set(after?.codes?.map((c) => c.id));
  before?.codes?.forEach((c) => c.id && !keep.has(c.id) && void deleteFile(c.id));
};

const change = (next: Login[]) => {
  logins = next;
  emit();
  persist();
};

export const vaultStore = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  getSnapshot: () => logins,
  async unlock() {
    const key = getSessionKey();
    if (!key) return false;
    try {
      logins = cipher ? (JSON.parse(await decryptText(key, cipher)) as Login[]) : [];
    } catch {
      toast("Couldn't open your vault data. Restore from a backup to avoid losing changes.");
      return false;
    }
    unlocked = true;
    emit();
    return true;
  },
  rekey() {
    if (!unlocked) return false;
    persist();
    return true;
  },
  lock() {
    unlocked = false;
    logins = [];
    emit();
  },
  load(list: Login[]) {
    change(list);
  },
  add(login: Login) {
    change([login, ...logins]);
  },
  update(login: Login) {
    dropCodes(logins.find((l) => l.id === login.id), login);
    change(logins.map((l) => (l.id === login.id ? login : l)));
  },
  remove(id: string) {
    dropCodes(logins.find((l) => l.id === id));
    change(logins.filter((l) => l.id !== id));
  },
  removeWithUndo(id: string) {
    const index = logins.findIndex((l) => l.id === id);
    if (index < 0) return () => {};
    const removed = logins[index];
    change(logins.filter((l) => l.id !== id));
    const timer = setTimeout(() => dropCodes(removed), 8000);
    let restored = false;
    return () => {
      if (restored) return;
      restored = true;
      clearTimeout(timer);
      const next = [...logins];
      next.splice(Math.min(index, next.length), 0, removed);
      change(next);
    };
  },
  assignCategory(ids: string[], categoryId: string) {
    const set = new Set(ids);
    change(logins.map((l) => (set.has(l.id) ? { ...l, category: categoryId } : l)));
  },
  toggleFavorite(id: string) {
    change(logins.map((l) => (l.id === id ? { ...l, favorite: !l.favorite } : l)));
  },
  clearCategory(categoryId: string) {
    change(logins.map((l) => (l.category === categoryId ? { ...l, category: undefined } : l)));
  },
};

export const useLogins = () => useSyncExternalStore(vaultStore.subscribe, vaultStore.getSnapshot);

registerBackup('vault', {
  get: () => cipher,
  set: (v: unknown) => {
    if (Array.isArray(v)) {
      if (unlocked) change(v as Login[]);
      return;
    }
    if (typeof v !== 'string') return;
    cipher = v;
    try {
      localStorage.setItem(STORAGE_KEY, v);
    } catch {
      /* storage unavailable */
    }
    if (unlocked) void vaultStore.unlock();
  },
  subscribe: (l) => {
    cipherListeners.add(l);
    return () => {
      cipherListeners.delete(l);
    };
  },
});
