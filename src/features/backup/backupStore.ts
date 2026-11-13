import { useSyncExternalStore } from 'react';
import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { ITERATIONS_LEGACY, decryptText, encryptText, getSessionKey } from '@/services/crypto';
import { addLog } from './backupLog';
import { exportArchive, importArchive, isAttachmentArchive, mirrorToBackup, restoreAttachments } from '@/services/fileStore';

interface Source {
  get: () => unknown;
  set: (v: any) => void;
  subscribe?: (l: () => void) => () => void;
}

const sources = new Map<string, Source>();

const requireKey = () => {
  const k = getSessionKey();
  if (!k) throw new Error('App is locked');
  return k;
};

export const BACKUP_DIR = 'RomOS';
export const BACKUP_FILE = 'romos-backup.json';
const ALT_FILE = 'romos-backup-new.json';
export const BACKUP_PATH = `Documents/${BACKUP_DIR}/${BACKUP_FILE}`;
/** v4 adds `iter` (PBKDF2 work factor) and `dk` (wrapped attachment key). v3 files stay readable. */
export const BACKUP_VERSION = 4;
export const BACKUP_FILES_PATH = 'Documents/RomOS/files';

const LAST_KEY = 'romos.lastBackup';
const SETTINGS_KEY = 'romos.settings';
const LOCK_KEY = 'romos.lock';
const PROFILE_KEY = 'romos.profile';
const DEBOUNCE_MS = 2500;

export type BackupState = 'idle' | 'saving' | 'error' | 'warning' | 'unavailable';
interface Status {
  lastAt: number | null;
  state: BackupState;
  error: string;
}

const lsGet = (k: string) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};

const readLast = (): number | null => {
  const v = Number(lsGet(LAST_KEY));
  return v > 0 ? v : null;
};

const isNative = () => Capacitor.isNativePlatform();

let status: Status = { lastAt: readLast(), state: isNative() ? 'idle' : 'unavailable', error: '' };
const listeners = new Set<() => void>();
const setStatus = (p: Partial<Status>) => {
  status = { ...status, ...p };
  listeners.forEach((l) => l());
};

export const backupEnabled = () => {
  try {
    return JSON.parse(lsGet(SETTINGS_KEY) ?? '{}').backup !== false;
  } catch {
    return true;
  }
};

export function registerBackup(key: string, src: Source) {
  sources.set(key, src);
}

/** Set by persist.ts: refuses backups while a store is still loading or failed to load. */
interface BackupGuard {
  blocked: () => 'loading' | 'failed' | null;
  failedKeys: () => string[];
  restored: (keys: string[]) => void;
}
let guard: BackupGuard | undefined;
export const setBackupGuard = (g: BackupGuard) => {
  guard = g;
};

const lockRecord = (): { salt?: string; iter?: number; dk?: string } => {
  try {
    return JSON.parse(lsGet(LOCK_KEY) ?? '{}');
  } catch {
    return {};
  }
};
const localSalt = (): string | undefined => {
  const s = lockRecord().salt;
  return typeof s === 'string' ? s : undefined;
};

const snapshot = () => {
  const data: Record<string, unknown> = {};
  sources.forEach((s, k) => (data[k] = s.get()));
  try {
    const p = JSON.parse(lsGet(PROFILE_KEY) ?? 'null');
    if (p) data.__profile = p;
  } catch {
    /* ignore */
  }
  return data;
};

let ready = false;
let restoring = false;
let timer: ReturnType<typeof setTimeout> | undefined;
let lastSerialized = '';
let scheduleTimer: ReturnType<typeof setInterval> | undefined;
let target: string | undefined;

/** Writes decoded backup data into every registered store (and the profile). */
export function applyBackupData(data: Record<string, unknown>) {
  restoring = true;
  try {
    sources.forEach((s, k) => {
      if (!(k in data)) return;
      if (Array.isArray(s.get()) && !Array.isArray(data[k])) return;
      s.set(data[k]);
    });
    guard?.restored(Object.keys(data));
    if (data.__profile && typeof data.__profile === 'object') {
      try {
        localStorage.setItem(PROFILE_KEY, JSON.stringify(data.__profile));
      } catch {
        /* storage unavailable */
      }
    }
  } finally {
    restoring = false;
  }
  lastSerialized = JSON.stringify(snapshot());
}

export interface BackupFile {
  app: string;
  version?: number;
  savedAt?: number;
  salt?: string;
  iter?: number;
  dk?: string;
  enc?: string;
  data?: unknown;
}

export function parseBackup(text: string): BackupFile {
  let parsed: BackupFile;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('Backup file is not valid');
  }
  if (parsed?.app !== 'RomOS') throw new Error('Backup file is not valid');
  return parsed;
}

export async function decodeBackup(parsed: BackupFile, key: CryptoKey): Promise<{ data: Record<string, unknown>; savedAt?: number }> {
  const data = typeof parsed.enc === 'string' ? JSON.parse(await decryptText(key, parsed.enc)) : parsed.data;
  if (typeof data !== 'object' || data === null || Array.isArray(data)) throw new Error('Backup file is not valid');
  return { data: data as Record<string, unknown>, savedAt: parsed.savedAt };
}

/** Uses the session key; only possible for files made with this install's salt (or the old salt-less format). */
async function decodeWithSession(parsed: BackupFile) {
  if (typeof parsed.enc === 'string' && typeof parsed.salt === 'string' && parsed.salt !== localSalt()) {
    addLog('encryption', 'error', 'Backup was encrypted with a different PIN or device; cannot decrypt');
    throw new Error('This backup was made with a different PIN or device. Restore it from the setup screen.');
  }
  if (typeof parsed.enc !== 'string') addLog('encryption', 'warn', 'Backup file is not encrypted (plain data)');
  try {
    const r = await decodeBackup(parsed, requireKey());
    if (typeof parsed.enc === 'string') addLog('encryption', 'info', 'Backup decrypted');
    return r;
  } catch (e) {
    addLog('encryption', 'error', `Decrypt failed: ${e instanceof Error ? e.message : 'unknown error'}`);
    throw e;
  }
}

const buildText = async () => {
  const savedAt = Date.now();
  const rec = lockRecord();
  const key = requireKey();
  const body = JSON.stringify(snapshot());
  addLog('encryption', 'info', `Encrypting backup (${Math.round(body.length / 1024)} KB, AES, iterations ${rec.iter ?? ITERATIONS_LEGACY})`);
  return JSON.stringify({
    app: 'RomOS',
    version: BACKUP_VERSION,
    savedAt,
    salt: rec.salt,
    iter: rec.iter ?? ITERATIONS_LEGACY,
    dk: rec.dk,
    enc: await encryptText(key, body),
  });
};

const writeTo = (directory: Directory, file: string, data: string) =>
  Filesystem.writeFile({ path: `${BACKUP_DIR}/${file}`, directory, encoding: Encoding.UTF8, recursive: true, data });

class FallbackSaved extends Error {}

/** Documents first (retrying once after asking for permission), then the app's private folder with a visible warning. */
async function writeSafely(file: string, data: string) {
  try {
    await writeTo(Directory.Documents, file, data);
    return;
  } catch {
    /* retry after asking for permission */
  }
  try {
    await Filesystem.requestPermissions();
    await writeTo(Directory.Documents, file, data);
    return;
  } catch (e) {
    const why = e instanceof Error ? e.message : 'unknown error';
    await writeTo(Directory.Data, file, data);
    throw new FallbackSaved(`Couldn't save to Documents (${why}). Backup is kept inside the app only and is lost if you uninstall.`);
  }
}

async function readText(file: string): Promise<string | null> {
  for (const directory of [Directory.Documents, Directory.Data]) {
    try {
      const res = await Filesystem.readFile({ path: `${BACKUP_DIR}/${file}`, directory, encoding: Encoding.UTF8 });
      return String(res.data);
    } catch {
      /* try next location */
    }
  }
  return null;
}

/** The saved backup file's text if one exists and is readable (first-launch restore). */
export const findBackupText = async () => (isNative() ? readText(BACKUP_FILE) : null);

let chain: Promise<unknown> = Promise.resolve();
/** Backups run one at a time so a slow write can never land after a newer one. */
export function runBackup(force = false): Promise<boolean> {
  const p = chain.then(() => doBackup(force));
  chain = p.catch(() => undefined);
  return p;
}

async function doBackup(force: boolean): Promise<boolean> {
  if (!isNative()) return false;
  if (!target || (!ready && !force)) return false;
  if (!force && !backupEnabled()) return false;
  const blocked = guard?.blocked();
  if (blocked === 'loading') return false;
  if (blocked === 'failed') {
    setStatus({ state: 'warning', error: `Backup paused: some saved data couldn't be loaded (${guard?.failedKeys().join(', ')}), so the existing backup was left untouched.` });
    addLog('backup', 'warn', `Backup skipped: data failed to load (${guard?.failedKeys().join(', ')}); existing backup untouched`);
    return false;
  }
  const serialized = JSON.stringify(snapshot());
  if (!force && serialized === lastSerialized) return false;
  setStatus({ state: 'saving', error: '' });
  addLog('backup', 'info', `Backup started (${force ? 'forced' : 'auto'}) to ${target}`);
  try {
    let attachWarn = '';
    try {
      await mirrorToBackup();
    } catch (e) {
      attachWarn = `Attachments weren't backed up (${e instanceof Error ? e.message : 'unknown error'}).`;
      addLog('backup', 'warn', attachWarn);
    }
    const text = await buildText();
    const savedAt = (JSON.parse(text) as { savedAt: number }).savedAt;
    try {
      await writeSafely(target, text);
    } catch (e) {
      if (!(e instanceof FallbackSaved)) throw e;
      lastSerialized = serialized;
      setStatus({ lastAt: savedAt, state: 'warning', error: e.message });
      addLog('backup', 'warn', e.message);
      return true;
    }
    addLog('backup', 'info', `Backup saved to ${target} (encrypted)`);
    lastSerialized = serialized;
    try {
      localStorage.setItem(LAST_KEY, String(savedAt));
    } catch {
      /* storage unavailable */
    }
    setStatus(
      target !== BACKUP_FILE
        ? { lastAt: savedAt, state: 'warning', error: `An older backup this PIN can't open was kept. New backups go to ${ALT_FILE}.` }
        : attachWarn
          ? { lastAt: savedAt, state: 'warning', error: attachWarn }
          : { lastAt: savedAt, state: 'idle', error: '' },
    );
    return true;
  } catch (e) {
    setStatus({ state: 'error', error: e instanceof Error ? e.message : 'Backup failed' });
    addLog('backup', 'error', `Backup failed: ${e instanceof Error ? e.message : 'unknown error'}`);
    return false;
  }
}

const schedule = () => {
  if (restoring || !ready) return;
  clearTimeout(timer);
  timer = setTimeout(() => void runBackup(), DEBOUNCE_MS);
};

/** Settings > Restore: replaces current data with the saved file (same PIN/install only). */
export async function restoreBackup(): Promise<boolean> {
  if (!isNative()) return false;
  addLog('restore', 'info', 'Restore started');
  try {
    const text = await readText(BACKUP_FILE);
    if (!text) {
      addLog('restore', 'warn', 'Restore: no backup file found');
      return false;
    }
    const { data, savedAt } = await decodeWithSession(parseBackup(text));
    applyBackupData(data);
    await restoreAttachments().catch((e) => {
      addLog('restore', 'warn', `Attachments not restored: ${e instanceof Error ? e.message : 'unknown error'}`);
      return 0;
    });
    addLog('restore', 'info', `Restore finished (${Object.keys(data).length} modules)`);
    if (typeof savedAt === 'number') {
      try {
        localStorage.setItem(LAST_KEY, String(savedAt));
      } catch {
        /* storage unavailable */
      }
      setStatus({ lastAt: savedAt, state: 'idle', error: '' });
    }
    return true;
  } catch (e) {
    setStatus({ state: 'error', error: e instanceof Error ? e.message : 'Restore failed' });
    addLog('restore', 'error', `Restore failed: ${e instanceof Error ? e.message : 'unknown error'}`);
    throw e instanceof Error ? e : new Error('Restore failed');
  }
}

/**
 * Settings > Export. File set (native): Documents/RomOS/romos-export-DATE.json plus Documents/RomOS/files/<id> (the sealed attachments,
 * synced first). Copy the whole RomOS folder to move phones. Web: the JSON plus romos-export-DATE.romosfiles when attachments exist.
 * Returns where it went.
 */
export async function exportBackupFile(): Promise<string> {
  try {
    const r = await doExport();
    addLog('export', 'info', `Exported (encrypted) to ${r}`);
    return r;
  } catch (e) {
    addLog('export', 'error', `Export failed: ${e instanceof Error ? e.message : 'unknown error'}`);
    throw e;
  }
}

async function doExport(): Promise<string> {
  const name = `romos-export-${new Date().toISOString().slice(0, 10)}.json`;
  if (isNative()) {
    let note = '';
    try {
      await mirrorToBackup();
    } catch (e) {
      note = ` (attachments not copied: ${e instanceof Error ? e.message : 'unknown error'})`;
      addLog('export', 'warn', `Attachments not copied: ${e instanceof Error ? e.message : 'unknown error'}`);
    }
    await writeTo(Directory.Documents, name, await buildText());
    return `Documents/${BACKUP_DIR}/${name}${note}`;
  }
  const text = await buildText();
  const save = (blob: Blob, file: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = file;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  save(new Blob([text], { type: 'application/json' }), name);
  const arc = await exportArchive();
  if (arc) save(arc, name.replace(/\.json$/, '.romosfiles'));
  return name;
}

/** Settings > Import for the encrypted format (plus any .romosfiles archives picked with it). Returns the number of modules restored. */
export async function importBackupText(text: string, archives: Blob[] = []): Promise<number> {
  addLog('import', 'info', 'Import started');
  try {
    const { data } = await decodeWithSession(parseBackup(text));
    applyBackupData(data);
    for (const a of archives) if (await isAttachmentArchive(a)) await importArchive(a);
    await restoreAttachments().catch(() => 0);
    const n = Object.keys(data).filter((k) => sources.has(k)).length;
    addLog('import', 'info', `Import finished (${n} modules)`);
    return n;
  } catch (e) {
    addLog('import', 'error', `Import failed: ${e instanceof Error ? e.message : 'unknown error'}`);
    throw e;
  }
}

/** Inspects the existing file once: ours keeps being updated; one this PIN cannot open is never overwritten. */
let started = false;
export async function startAutoBackup() {
  if (!isNative() || started) return;
  started = true;
  target = BACKUP_FILE;
  const text = await readText(BACKUP_FILE);
  if (text) {
    try {
      await decodeWithSession(parseBackup(text));
    } catch {
      target = ALT_FILE;
      addLog('backup', 'warn', `Existing backup can't be opened with this PIN; new backups go to ${ALT_FILE}`);
      setStatus({ state: 'warning', error: `An existing backup couldn't be opened with this PIN, so it was kept. New backups go to ${ALT_FILE}.` });
    }
  }
  ready = true;
  sources.forEach((s) => s.subscribe?.(schedule));
  clearInterval(scheduleTimer);
  scheduleTimer = setInterval(schedule, 10_000);
  if (backupEnabled()) void runBackup(true);
}

export async function deleteBackupFile() {
  if (!isNative()) return;
  await Filesystem.rmdir({ path: `${BACKUP_DIR}/files`, directory: Directory.Documents, recursive: true }).catch(() => undefined);
  for (const file of [BACKUP_FILE, ALT_FILE]) {
    for (const directory of [Directory.Documents, Directory.Data]) {
      await Filesystem.deleteFile({ path: `${BACKUP_DIR}/${file}`, directory }).catch(() => undefined);
    }
  }
}

export const useBackupStatus = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
    () => status,
  );

export function relativeTime(ts: number, now = Date.now()) {
  const m = Math.floor((now - ts) / 60_000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} hr ago`;
  const d = Math.floor(h / 24);
  return d === 1 ? 'yesterday' : `${d} days ago`;
}
