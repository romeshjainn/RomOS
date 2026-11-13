import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { decryptBytes, encryptBytes, fromB64, getDataKey, toB64 } from '@/services/crypto';

export interface FileRef {
  id: string;
  name: string;
  type: string;
  size: number;
}

export const MAX_FILE_BYTES = 10 * 1024 * 1024;

/** Where the backup keeps its copy of the (already encrypted) attachment files, under Documents. */
export const MIRROR_DIR = 'RomOS/files';

const DIR = 'romos-files';
const SHARE_DIR = 'share';
const native = () => Capacitor.isNativePlatform();

/*
 * Stored format: MAGIC (8 bytes) + AES-GCM iv (12) + ciphertext/tag, key = per-install data key.
 * Anything without MAGIC is a legacy plaintext file; it still opens and is sealed in place on first read or backup.
 */
const MAGIC = Uint8Array.from([0x52, 0x4d, 0x46, 0x49, 0x4c, 0x45, 0x01, 0x00]);
const isSealed = (b: Uint8Array) => b.length > MAGIC.length + 28 && MAGIC.every((v, i) => b[i] === v);

const LOCKED = 'RomOS is locked. Unlock to open attachments.';
const requireKey = () => {
  const k = getDataKey();
  if (!k) throw new Error(LOCKED);
  return k;
};

const seal = async (plain: Uint8Array) => {
  const body = await encryptBytes(requireKey(), plain);
  const out = new Uint8Array(MAGIC.length + body.length);
  out.set(MAGIC);
  out.set(body, MAGIC.length);
  return out;
};

const lsList = (k: string): string[] => {
  try {
    const v = JSON.parse(localStorage.getItem(k) ?? '[]');
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
};
const lsSave = (k: string, v: string[]) => {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {
    /* storage unavailable */
  }
};
const ENC_KEY = 'romos.files.enc';
const DEL_KEY = 'romos.files.del';
const markSealed = (id: string) => {
  const l = lsList(ENC_KEY);
  if (!l.includes(id)) lsSave(ENC_KEY, [...l, id]);
};

/* ---------- raw storage (always the stored, possibly sealed, bytes) ---------- */

const idb = (): Promise<IDBDatabase> =>
  new Promise((resolve, reject) => {
    const req = indexedDB.open('romos-files', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('files');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });

const idbRun = async <T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> => {
  const db = await idb();
  return new Promise((resolve, reject) => {
    const req = fn(db.transaction('files', mode).objectStore('files'));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
};

const rawRead = async (id: string): Promise<Uint8Array | undefined> => {
  if (native()) {
    const { data } = await Filesystem.readFile({ path: `${DIR}/${id}`, directory: Directory.Data });
    return typeof data === 'string' ? fromB64(data) : new Uint8Array(await data.arrayBuffer());
  }
  const blob = await idbRun<Blob | undefined>('readonly', (s) => s.get(id));
  return blob ? new Uint8Array(await blob.arrayBuffer()) : undefined;
};

const rawWrite = async (id: string, bytes: Uint8Array) => {
  if (native()) await Filesystem.writeFile({ path: `${DIR}/${id}`, data: toB64(bytes), directory: Directory.Data, recursive: true });
  else await idbRun('readwrite', (s) => s.put(new Blob([bytes as BlobPart]), id));
};

/* ---------- public API (signatures unchanged) ---------- */

export async function saveFile(file: Blob, name: string, id: string = crypto.randomUUID()): Promise<FileRef> {
  if (file.size > MAX_FILE_BYTES) throw new Error(`${name} is larger than ${MAX_FILE_BYTES / 1048576} MB`);
  requireKey();
  const ref: FileRef = { id, name, type: file.type, size: file.size };
  try {
    await rawWrite(id, await seal(new Uint8Array(await file.arrayBuffer())));
  } catch {
    throw new Error(`Couldn't save ${name}. Storage may be full.`);
  }
  markSealed(id);
  lsSave(DEL_KEY, lsList(DEL_KEY).filter((x) => x !== id));
  return ref;
}

export async function readFile(ref: FileRef): Promise<Blob> {
  let raw: Uint8Array | undefined;
  try {
    raw = await rawRead(ref.id);
  } catch {
    /* treated as missing */
  }
  if (!raw) throw new Error(`${ref.name} is missing from storage`);
  let plain: Uint8Array;
  if (isSealed(raw)) {
    try {
      plain = await decryptBytes(requireKey(), raw.subarray(MAGIC.length));
    } catch (e) {
      throw e instanceof Error && e.message === LOCKED ? e : new Error(`Couldn't decrypt ${ref.name}`);
    }
  } else {
    plain = raw;
    if (getDataKey()) {
      try {
        await rawWrite(ref.id, await seal(raw));
        markSealed(ref.id);
      } catch {
        /* stays legacy until next time */
      }
    }
  }
  return new Blob([plain as BlobPart], { type: ref.type || 'application/octet-stream' });
}

export async function deleteFile(id: string): Promise<void> {
  try {
    if (native()) await Filesystem.deleteFile({ path: `${DIR}/${id}`, directory: Directory.Data });
    else await idbRun('readwrite', (s) => s.delete(id));
  } catch {
    /* already gone */
  }
  lsSave(ENC_KEY, lsList(ENC_KEY).filter((x) => x !== id));
  lsSave(DEL_KEY, [...new Set([...lsList(DEL_KEY), id])]);
}

/** Removes every stored attachment (used by erase-all). */
export async function eraseAllFiles(): Promise<void> {
  try {
    if (native()) await Filesystem.rmdir({ path: DIR, directory: Directory.Data, recursive: true });
    else await idbRun('readwrite', (s) => s.clear());
  } catch {
    /* nothing stored */
  }
}

export async function dataUrlToBlob(dataUrl: string): Promise<Blob> {
  return (await fetch(dataUrl)).blob();
}

/* ---------- share / open: decrypted copies live only in Cache and are removed afterwards ---------- */

export const purgeShareCache = async () => {
  if (native()) await Filesystem.rmdir({ path: SHARE_DIR, directory: Directory.Cache, recursive: true }).catch(() => undefined);
};

const SHARE_TTL_MS = 120_000;

export async function shareStored(ref: FileRef, blob?: Blob): Promise<void> {
  blob ??= await readFile(ref);
  const file = new File([blob], ref.name, { type: ref.type });
  if (native()) {
    await purgeShareCache();
    const path = `${SHARE_DIR}/${ref.id}-${ref.name}`;
    await Filesystem.writeFile({ path, data: toB64(new Uint8Array(await file.arrayBuffer())), directory: Directory.Cache, recursive: true });
    // The receiving app may still be reading the file when the share sheet closes, so removal is delayed.
    // Anything left behind (app killed) is purged on the next share and on the next unlock.
    setTimeout(() => void Filesystem.deleteFile({ path, directory: Directory.Cache }).catch(() => undefined), SHARE_TTL_MS);
    const { uri } = await Filesystem.getUri({ path, directory: Directory.Cache });
    try {
      await Share.share({ title: ref.name, url: uri });
    } catch (e) {
      if (!/cancel/i.test((e as Error).message)) throw e;
    }
    return;
  }
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: ref.name });
    } catch (e) {
      if ((e as Error).name !== 'AbortError') throw e;
    }
    return;
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = ref.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export async function openStored(ref: FileRef, blob?: Blob): Promise<void> {
  if (native()) return shareStored(ref, blob);
  const url = URL.createObjectURL(blob ?? (await readFile(ref)));
  window.open(url, '_blank', 'noopener');
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/* ---------- backup support ---------- */

const NOT_FOUND = /not exist|no such|not found|doesn.t exist/i;

const listDir = async (directory: Directory, path: string): Promise<{ name: string; size: number }[]> => {
  try {
    const { files } = await Filesystem.readdir({ path, directory });
    return files.filter((f) => f.type === 'file').map((f) => ({ name: f.name, size: f.size }));
  } catch (e) {
    if (NOT_FOUND.test(e instanceof Error ? e.message : String(e))) return [];
    throw e;
  }
};

const mkdirp = (directory: Directory, path: string) => Filesystem.mkdir({ path, directory, recursive: true }).catch(() => undefined);

/** Seals any legacy plaintext file in place. Ids already known to be sealed are skipped, so this is a one-time cost. */
async function sealLegacy(ids: string[]) {
  if (!getDataKey()) return;
  const known = new Set(lsList(ENC_KEY));
  for (const id of ids) {
    if (known.has(id)) continue;
    try {
      const raw = await rawRead(id);
      if (!raw) continue;
      if (!isSealed(raw)) await rawWrite(id, await seal(raw));
      markSealed(id);
    } catch {
      /* skipped; never copied while unsealed */
    }
  }
}

/**
 * Incremental copy of the sealed attachment files into Documents/RomOS/files (native copy, no base64 round trip).
 * Only new or size-changed ids are copied; deletions are applied only for ids this app deleted itself.
 */
export async function mirrorToBackup(): Promise<number> {
  if (!native()) return 0;
  const ids = (await listDir(Directory.Data, DIR)).map((f) => f.name);
  await sealLegacy(ids);
  const sealed = new Set(lsList(ENC_KEY));
  const src = (await listDir(Directory.Data, DIR)).filter((f) => sealed.has(f.name));
  await mkdirp(Directory.Documents, MIRROR_DIR);
  const dest = new Map((await listDir(Directory.Documents, MIRROR_DIR)).map((f) => [f.name, f.size]));
  let copied = 0;
  for (const f of src) {
    if (dest.get(f.name) === f.size) continue;
    const to = `${MIRROR_DIR}/${f.name}`;
    await Filesystem.deleteFile({ path: to, directory: Directory.Documents }).catch(() => undefined);
    await Filesystem.copy({ from: `${DIR}/${f.name}`, directory: Directory.Data, to, toDirectory: Directory.Documents });
    copied++;
  }
  const pending = lsList(DEL_KEY);
  for (const id of pending) {
    if (dest.has(id)) await Filesystem.deleteFile({ path: `${MIRROR_DIR}/${id}`, directory: Directory.Documents }).catch(() => undefined);
  }
  if (pending.length) lsSave(DEL_KEY, []);
  return copied;
}

/** Brings attachments from Documents/RomOS/files back into the app (restore on a new phone or in place). */
export async function restoreAttachments(): Promise<number> {
  if (!native()) return 0;
  const backed = await listDir(Directory.Documents, MIRROR_DIR);
  if (!backed.length) return 0;
  const local = new Map((await listDir(Directory.Data, DIR)).map((f) => [f.name, f.size]));
  await mkdirp(Directory.Data, DIR);
  let restored = 0;
  for (const f of backed) {
    if (local.get(f.name) === f.size) continue;
    const to = `${DIR}/${f.name}`;
    await Filesystem.deleteFile({ path: to, directory: Directory.Data }).catch(() => undefined);
    await Filesystem.copy({ from: `${MIRROR_DIR}/${f.name}`, directory: Directory.Documents, to, toDirectory: Directory.Data });
    markSealed(f.name);
    restored++;
  }
  return restored;
}

/* Web preview/export: one archive file next to the JSON export. Records: u32 idLen, id, u32 size, sealed bytes. */
const ARC_MAGIC = 'RMARC001';

export const isAttachmentArchive = async (f: Blob) => f.size >= ARC_MAGIC.length && (await f.slice(0, ARC_MAGIC.length).text()) === ARC_MAGIC;

export async function exportArchive(): Promise<Blob | null> {
  if (native()) return null;
  const keys = (await idbRun<IDBValidKey[]>('readonly', (s) => s.getAllKeys())).map(String);
  await sealLegacy(keys);
  const sealed = new Set(lsList(ENC_KEY));
  const parts: BlobPart[] = [ARC_MAGIC];
  let n = 0;
  for (const id of keys) {
    if (!sealed.has(id)) continue;
    const blob = await idbRun<Blob | undefined>('readonly', (s) => s.get(id));
    if (!blob) continue;
    const idb8 = new TextEncoder().encode(id);
    const head = new DataView(new ArrayBuffer(4));
    head.setUint32(0, idb8.length);
    const size = new DataView(new ArrayBuffer(4));
    size.setUint32(0, blob.size);
    parts.push(head.buffer, idb8 as BlobPart, size.buffer, blob);
    n++;
  }
  return n ? new Blob(parts) : null;
}

export async function importArchive(file: Blob): Promise<number> {
  if (!(await isAttachmentArchive(file))) throw new Error('Not a RomOS attachments file');
  let pos = ARC_MAGIC.length;
  let n = 0;
  const u32 = async (at: number) => new DataView(await file.slice(at, at + 4).arrayBuffer()).getUint32(0);
  while (pos + 4 <= file.size) {
    const idLen = await u32(pos);
    const id = await file.slice(pos + 4, pos + 4 + idLen).text();
    const size = await u32(pos + 4 + idLen);
    const start = pos + 8 + idLen;
    if (start + size > file.size) throw new Error('Attachments file is damaged');
    const bytes = new Uint8Array(await file.slice(start, start + size).arrayBuffer());
    await rawWrite(id, bytes);
    markSealed(id);
    pos = start + size;
    n++;
  }
  return n;
}
