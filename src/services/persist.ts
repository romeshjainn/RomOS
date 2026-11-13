import { useSyncExternalStore } from 'react';
import { registerBackup, setBackupGuard } from '@/features/backup/backupStore';
import { toast } from '@/components/common/Feedback';
import { decryptText, encryptText, getSessionKey } from '@/services/crypto';

interface Source {
  get: () => unknown;
  set: (v: any) => void;
  subscribe?: (l: () => void) => () => void;
}

const PREFIX = 'romos.data.';
const sources = new Map<string, Source>();
const setters = new Map<string, (v: any) => void>();
const hydrating = new Set<string>();
const queues = new Map<string, Promise<unknown>>();
const inflight = new Set<string>();
const failed = new Set<string>();
let unlocked = false;

/* Hydration-ready signal: true once every registered store has finished loading (or there is nothing to load). */
const readyListeners = new Set<() => void>();
const emitReady = () => readyListeners.forEach((l) => l());
const hasLock = () => {
  try {
    return !!localStorage.getItem('romos.lock');
  } catch {
    return false;
  }
};
export const isPersistReady = () => import.meta.env.DEV || !hasLock() || (unlocked && inflight.size === 0);
const subscribeReady = (l: () => void) => {
  readyListeners.add(l);
  return () => {
    readyListeners.delete(l);
  };
};
export const usePersistReady = () => useSyncExternalStore(subscribeReady, isPersistReady);
export const whenPersistReady = () =>
  new Promise<void>((resolve) => {
    if (isPersistReady()) return resolve();
    const off = subscribeReady(() => {
      if (!isPersistReady()) return;
      off();
      resolve();
    });
  });
/** Store keys whose saved data could not be read or decrypted this session. */
export const persistFailures = () => [...failed];

export const applyPersisted = (key: string, value: unknown) => setters.get(key)?.(value);

const openDb = () =>
  new Promise<IDBDatabase>((res, rej) => {
    const r = indexedDB.open('romos', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('data');
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });

const idbGet = async (k: string) => {
  const db = await openDb();
  return new Promise<string | undefined>((res, rej) => {
    const r = db.transaction('data').objectStore('data').get(k);
    r.onsuccess = () => res(r.result as string | undefined);
    r.onerror = () => rej(r.error);
  });
};

const idbSet = async (k: string, v: string) => {
  const db = await openDb();
  return new Promise<void>((res, rej) => {
    const tx = db.transaction('data', 'readwrite');
    tx.objectStore('data').put(v, k);
    tx.oncomplete = () => res();
    tx.onerror = () => rej(tx.error);
  });
};

let lastSaveToast = 0;

const save = (key: string, src: Source): Promise<boolean> => {
  const k = getSessionKey();
  if (unlocked && k && failed.has(key)) {
    const now = Date.now();
    if (now - lastSaveToast > 10_000) {
      lastSaveToast = now;
      toast("Saved data couldn't be loaded, so new changes won't be saved. Restore from a backup.");
    }
    return Promise.resolve(false);
  }
  if (!unlocked || !k) return Promise.resolve(false);
  const snapshot = JSON.stringify(src.get());
  const next = (queues.get(key) ?? Promise.resolve()).then(async () => {
    try {
      await idbSet(key, await encryptText(k, snapshot));
      return true;
    } catch {
      const now = Date.now();
      if (now - lastSaveToast > 10_000) {
        lastSaveToast = now;
        toast("Couldn't save changes");
      }
      return false;
    }
  });
  queues.set(key, next);
  return next;
};

async function hydrate(key: string, src: Source) {
  const k = getSessionKey();
  if (!k) return;
  inflight.add(key);
  emitReady();
  try {
    await hydrateInner(key, src, k);
  } finally {
    inflight.delete(key);
    emitReady();
  }
}

async function hydrateInner(key: string, src: Source, k: CryptoKey) {
  let raw: string | undefined;
  let readFailed = false;
  try {
    raw = await idbGet(key);
  } catch {
    readFailed = true;
  }
  let legacy = false;
  if (raw === undefined) {
    try {
      raw = localStorage.getItem(PREFIX + key) ?? undefined;
      legacy = raw !== undefined;
    } catch {
      /* ignore */
    }
  }
  if (!raw) {
    // A failed read is not "no data": the store stays blocked from saving and from backups.
    if (readFailed) failed.add(key);
    else failed.delete(key);
    return;
  }
  try {
    const json = raw[0] === '[' || raw[0] === '{' ? raw : await decryptText(k, raw);
    hydrating.add(key);
    try {
      src.set(JSON.parse(json));
    } finally {
      hydrating.delete(key);
    }
  } catch {
    failed.add(key);
    return;
  }
  failed.delete(key);
  if (legacy || (raw[0] === '[' || raw[0] === '{')) {
    await save(key, src);
    try {
      localStorage.removeItem(PREFIX + key);
    } catch {
      /* ignore */
    }
  }
}

export async function unlockPersisted() {
  unlocked = true;
  const all = Promise.all([...sources].map(([key, src]) => hydrate(key, src)));
  emitReady();
  await all;
  emitReady();
}

export async function rekeyPersisted() {
  if (!unlocked) return false;
  if (failed.size) throw new Error("Some saved data couldn't be loaded, so the PIN can't be changed safely.");
  const results = await Promise.all([...sources].map(([key, src]) => save(key, src)));
  if (!results.every(Boolean)) throw new Error("Couldn't re-encrypt all data. Your PIN was not changed.");
  return true;
}

export function lockPersisted() {
  unlocked = false;
  emitReady();
}

let guardSet = false;

export function registerPersisted(key: string, src: Source) {
  if (!guardSet) {
    guardSet = true;
    setBackupGuard({
      blocked: () => (failed.size ? 'failed' : inflight.size ? 'loading' : null),
      failedKeys: persistFailures,
      restored: (keys) => keys.forEach((k) => failed.delete(k)),
    });
  }
  sources.set(key, src);
  setters.set(key, src.set);
  if (unlocked) void hydrate(key, src);
  else emitReady();
  src.subscribe?.(() => {
    if (!unlocked || hydrating.has(key)) return;
    void save(key, src);
  });
  registerBackup(key, src);
}
