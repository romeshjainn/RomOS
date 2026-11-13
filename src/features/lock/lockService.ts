import { Capacitor } from '@capacitor/core';
import { AccessControl, NativeBiometric } from '@capgo/capacitor-native-biometric';
import {
  ITERATIONS, ITERATIONS_LEGACY, createDataKey, decryptText, deriveKey, encryptText, getDataKey, getSessionKey, newSalt, rewrapDataKey, setDataKey, setSessionKey,
  unwrapDataKey,
} from '@/services/crypto';
import { applyBackupData, decodeBackup, parseBackup, runBackup, startAutoBackup } from '@/features/backup';
import { importArchive, isAttachmentArchive, purgeShareCache, restoreAttachments } from '@/services/fileStore';
import { rekeyPersisted, unlockPersisted } from '@/services/persist';
import { vaultStore } from '@/features/vault/vaultStore';

const LOCK_KEY = 'romos.lock';
const BIO_KEY = 'romos.lock.bio';
const FAIL_KEY = 'romos.lock.fails';
const SERVER = 'app.romos.lock';
const VERIFIER = 'romos-ok';

/** iter: PBKDF2 work factor (absent = legacy 310000). dk: attachment data key wrapped by the PIN-derived key (absent = not created yet). */
type LockRecord = { salt: string; verifier: string; iter?: number; dk?: string };
type Fails = { n: number; until: number };

const read = (k: string) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const write = (k: string, v: string | null) => {
  try {
    if (v === null) localStorage.removeItem(k);
    else localStorage.setItem(k, v);
  } catch {
    /* storage unavailable */
  }
};

export const hasPin = () => !!read(LOCK_KEY);
export const isNative = () => Capacitor.isNativePlatform();
export const biometricEnabled = () => read(BIO_KEY) === '1';

const WEAK = new Set(['123456', '654321', '123123', '112233', '121212', '123321', '159753', '147258', '258369', '142536', '696969', '520520', '101010', '123654', '987123']);

/** Returns why a PIN is too easy to guess, or null. A 6-digit PIN is still brute-forceable offline from a stolen backup; this only removes the obvious ones. */
export function weakPinReason(pin: string): string | null {
  if (!/^\d{6}$/.test(pin)) return 'Use exactly 6 digits.';
  const d = [...pin].map(Number);
  const step = (n: number) => d.every((x, i) => i === 0 || (x - d[i - 1] + 10) % 10 === n);
  if (new Set(d).size === 1 || step(1) || step(9) || WEAK.has(pin)) return 'That PIN is too easy to guess. Pick another.';
  if (pin.slice(0, 3) === pin.slice(3) || pin.slice(0, 2) === pin.slice(2, 4) && pin.slice(2, 4) === pin.slice(4) || new Set(d).size <= 2) {
    return 'That PIN is too easy to guess. Pick another.';
  }
  return null;
}

/** True when a lock record exists but cannot be parsed (the PIN can then never be verified). */
export const lockRecordDamaged = () => {
  const raw = read(LOCK_KEY);
  if (!raw) return false;
  try {
    JSON.parse(raw);
    return false;
  } catch {
    return true;
  }
};

const readRecord = (): LockRecord | null => {
  const raw = read(LOCK_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as LockRecord;
  } catch {
    return null;
  }
};

/** Loads (or, for installs from before attachment encryption, creates) the data key and stores it in the lock record. */
async function loadDataKey(key: CryptoKey, rec: LockRecord) {
  if (rec.dk) {
    setDataKey(await unwrapDataKey(key, rec.dk));
    return;
  }
  const fresh = await createDataKey(key);
  write(LOCK_KEY, JSON.stringify({ ...rec, dk: fresh.wrapped } satisfies LockRecord));
  setDataKey(fresh.key);
}

/** New salt + current work factor; the data key is only re-wrapped, so attachments stay readable. */
async function rekey(pin: string) {
  const old = readRecord();
  const oldKey = getSessionKey();
  const salt = newSalt();
  const key = await deriveKey(pin, salt, ITERATIONS);
  let dk: string;
  let dkKey: CryptoKey;
  if (old?.dk && oldKey) {
    dk = await rewrapDataKey(oldKey, key, old.dk);
    dkKey = await unwrapDataKey(key, dk);
  } else {
    ({ wrapped: dk, key: dkKey } = await createDataKey(key));
  }
  const oldRaw = read(LOCK_KEY);
  const oldDataKey = getDataKey();
  try {
    write(LOCK_KEY, JSON.stringify({ salt, iter: ITERATIONS, verifier: await encryptText(key, VERIFIER), dk } satisfies LockRecord));
    setSessionKey(key);
    setDataKey(dkKey);
    if (!vaultStore.rekey()) await vaultStore.unlock();
    if (await rekeyPersisted()) void runBackup(true);
    else await unlockPersisted();
  } catch (e) {
    if (oldRaw && oldKey) {
      write(LOCK_KEY, oldRaw);
      setSessionKey(oldKey);
      setDataKey(oldDataKey);
      vaultStore.rekey();
      await rekeyPersisted().catch(() => false);
    }
    throw e;
  }
  void startAutoBackup();
}

export async function setupPin(pin: string) {
  write(BIO_KEY, null);
  if (isNative()) await NativeBiometric.deleteCredentials({ server: SERVER }).catch(() => undefined);
  await rekey(pin);
}

/** First-launch restore: the key comes from the PIN plus the salt and work factor stored in the backup file, so the old PIN keeps working. */
export async function restoreFromBackup(text: string, pin: string, archives: Blob[] = []) {
  if (hasPin()) throw new Error('RomOS is already set up on this device');
  const parsed = parseBackup(text);
  if (typeof parsed.salt !== 'string') throw new Error('This backup is from an older version and cannot be restored on a new install.');
  const iter = typeof parsed.iter === 'number' && parsed.iter >= ITERATIONS_LEGACY ? parsed.iter : ITERATIONS_LEGACY;
  const key = await deriveKey(pin, parsed.salt, iter);
  let decoded: Awaited<ReturnType<typeof decodeBackup>>;
  try {
    decoded = await decodeBackup(parsed, key);
  } catch {
    throw new Error('Wrong PIN for this backup');
  }
  const rec: LockRecord = { salt: parsed.salt, iter, verifier: await encryptText(key, VERIFIER), dk: parsed.dk };
  if (rec.dk) {
    try {
      setDataKey(await unwrapDataKey(key, rec.dk));
    } catch {
      throw new Error('This backup is damaged');
    }
    write(LOCK_KEY, JSON.stringify(rec));
  } else {
    write(LOCK_KEY, JSON.stringify(rec));
    await loadDataKey(key, rec);
  }
  write(BIO_KEY, null);
  setSessionKey(key);
  await unlockPersisted();
  applyBackupData(decoded.data);
  await vaultStore.unlock();
  for (const a of archives) if (await isAttachmentArchive(a)) await importArchive(a).catch(() => 0);
  await restoreAttachments().catch(() => 0);
  void afterUnlock(pin, iter);
}

/** Starts auto-backup first (so it inspects the existing file with the old key), then upgrades the KDF in the background. */
async function afterUnlock(pin: string, iter: number) {
  await startAutoBackup();
  if (iter >= ITERATIONS) return;
  try {
    await rekey(pin);
  } catch {
    /* stays on the old work factor until the next unlock */
  }
}

export async function verifyPin(pin: string) {
  const rec = readRecord();
  if (!rec) return false;
  try {
    const iter = rec.iter ?? ITERATIONS_LEGACY;
    const key = await deriveKey(pin, rec.salt, iter);
    if ((await decryptText(key, rec.verifier)) !== VERIFIER) return false;
    setSessionKey(key);
    await loadDataKey(key, rec);
    await vaultStore.unlock();
    await unlockPersisted();
    void purgeShareCache();
    void afterUnlock(pin, iter);
    return true;
  } catch {
    return false;
  }
}

export async function biometricAvailable() {
  if (!isNative()) return false;
  try {
    return (await NativeBiometric.isAvailable()).isAvailable;
  } catch {
    return false;
  }
}

export async function enableBiometric(pin: string) {
  if (!(await verifyPin(pin))) return false;
  await NativeBiometric.setCredentials({
    server: SERVER,
    username: 'romos',
    password: pin,
    accessControl: AccessControl.BIOMETRY_CURRENT_SET,
  });
  write(BIO_KEY, '1');
  return true;
}

export async function disableBiometric() {
  write(BIO_KEY, null);
  if (isNative()) await NativeBiometric.deleteCredentials({ server: SERVER }).catch(() => undefined);
}

export async function unlockWithBiometric() {
  try {
    const c = await NativeBiometric.getSecureCredentials({ server: SERVER, title: 'Unlock RomOS' });
    return await verifyPin(c.password);
  } catch {
    return false;
  }
}

export function getFails(): Fails {
  try {
    return { n: 0, until: 0, ...JSON.parse(read(FAIL_KEY) ?? '{}') };
  } catch {
    return { n: 0, until: 0 };
  }
}

export function recordFail(): Fails {
  const n = getFails().n + 1;
  const wait = n >= 5 ? Math.min(30 * 2 ** (n - 5), 900) * 1000 : 0;
  const f = { n, until: wait ? Date.now() + wait : 0 };
  write(FAIL_KEY, JSON.stringify(f));
  return f;
}

export const clearFails = () => write(FAIL_KEY, null);

export function autoLockMs() {
  try {
    const v = (JSON.parse(read('romos.settings') ?? '{}') as { autoLock?: string }).autoLock ?? '1 min';
    if (v === 'Never') return Infinity;
    const [n, unit] = v.split(' ');
    return Number(n) * (unit === 'sec' ? 1000 : 60000);
  } catch {
    return 60000;
  }
}
