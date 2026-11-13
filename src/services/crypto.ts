/** Work factor of installs created before the KDF upgrade; their lock record has no `iter`. */
export const ITERATIONS_LEGACY = 310000;
/** Work factor for new and upgraded installs (about 160 ms on a desktop, est. 0.5-0.9 s on a mid-range phone). */
export const ITERATIONS = 1_000_000;
const enc = new TextEncoder();
const dec = new TextDecoder();

export const toB64 = (b: Uint8Array) => {
  let s = '';
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(s);
};
export const fromB64 = (s: string) => {
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
};

export const newSalt = () => toB64(crypto.getRandomValues(new Uint8Array(16)));

export async function deriveKey(pin: string, saltB64: string, iterations: number = ITERATIONS_LEGACY): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey('raw', enc.encode(pin), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: fromB64(saltB64) as BufferSource, iterations, hash: 'SHA-256' },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export async function encryptText(key: CryptoKey, plain: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(plain)));
  const out = new Uint8Array(iv.length + ct.length);
  out.set(iv);
  out.set(ct, iv.length);
  return toB64(out);
}

export async function decryptText(key: CryptoKey, payload: string): Promise<string> {
  const buf = fromB64(payload);
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: buf.slice(0, 12) }, key, buf.slice(12));
  return dec.decode(pt);
}

let sessionKey: CryptoKey | null = null;
export const setSessionKey = (k: CryptoKey | null) => {
  sessionKey = k;
};
export const getSessionKey = () => sessionKey;

/* ---------- attachment data key: random per install, wrapped by the PIN-derived key ---------- */

const importDataKey = (raw: Uint8Array) =>
  crypto.subtle.importKey('raw', raw as BufferSource, 'AES-GCM', false, ['encrypt', 'decrypt']);

/** Returns the wrapped form (store it) and the usable key. */
export async function createDataKey(pinKey: CryptoKey): Promise<{ wrapped: string; key: CryptoKey }> {
  const raw = crypto.getRandomValues(new Uint8Array(32));
  return { wrapped: await encryptText(pinKey, toB64(raw)), key: await importDataKey(raw) };
}

export async function unwrapDataKey(pinKey: CryptoKey, wrapped: string): Promise<CryptoKey> {
  return importDataKey(fromB64(await decryptText(pinKey, wrapped)));
}

/** A PIN change or KDF upgrade only re-wraps; files stay readable. */
export async function rewrapDataKey(oldPinKey: CryptoKey, newPinKey: CryptoKey, wrapped: string): Promise<string> {
  return encryptText(newPinKey, await decryptText(oldPinKey, wrapped));
}

let dataKey: CryptoKey | null = null;
export const setDataKey = (k: CryptoKey | null) => {
  dataKey = k;
};
export const getDataKey = () => dataKey;

export async function encryptBytes(key: CryptoKey, plain: Uint8Array): Promise<Uint8Array> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plain as BufferSource));
  const out = new Uint8Array(12 + ct.length);
  out.set(iv);
  out.set(ct, 12);
  return out;
}

export async function decryptBytes(key: CryptoKey, buf: Uint8Array): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: buf.subarray(0, 12) as BufferSource }, key, buf.subarray(12) as BufferSource));
}
