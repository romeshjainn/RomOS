import { registerPersisted } from '@/services/persist';
import { MAX_FILE_BYTES, dataUrlToBlob, deleteFile, openStored, readFile, saveFile, shareStored } from '@/services/fileStore';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { Award, BadgeCheck, Car, CreditCard, FileText, Fingerprint, Plane, ShieldPlus } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { DocItem, DocKind, StoredFile } from './types';

export const DOC_KINDS: Record<DocKind, { label: string; icon: LucideIcon; bg: string; fg: string; numberLabel: string; placeholder: string }> = {
  aadhaar: { label: 'Aadhaar', icon: Fingerprint, bg: 'var(--color-accent-soft)', fg: 'var(--color-accent-strong)', numberLabel: 'Aadhaar number', placeholder: '1234 5678 9012' },
  pan: { label: 'PAN', icon: CreditCard, bg: 'color-mix(in srgb, var(--color-mod-notes) 15%, transparent)', fg: 'var(--color-mod-notes)', numberLabel: 'PAN', placeholder: 'ABCDE1234F' },
  licence: { label: 'Driving licence', icon: Car, bg: 'color-mix(in srgb, var(--color-warn) 20%, transparent)', fg: 'var(--color-warn-text)', numberLabel: 'Licence number', placeholder: 'KA01 20190012345' },
  passport: { label: 'Passport', icon: Plane, bg: 'color-mix(in srgb, var(--color-mod-docs) 15%, transparent)', fg: 'var(--color-mod-docs)', numberLabel: 'Passport number', placeholder: 'N1234567' },
  voter: { label: 'Voter ID', icon: BadgeCheck, bg: 'color-mix(in srgb, var(--color-mod-events) 15%, transparent)', fg: 'var(--color-mod-events)', numberLabel: 'EPIC number', placeholder: 'ABC1234567' },
  insurance: { label: 'Insurance', icon: ShieldPlus, bg: 'color-mix(in srgb, var(--color-ok) 15%, transparent)', fg: 'var(--color-ok-text)', numberLabel: 'Policy number', placeholder: 'Policy #' },
  certificate: { label: 'Certificate', icon: Award, bg: 'color-mix(in srgb, var(--color-mod-links) 15%, transparent)', fg: 'var(--color-mod-links)', numberLabel: 'Certificate / reg. no.', placeholder: 'Optional' },
  other: { label: 'Other', icon: FileText, bg: 'var(--color-elevated)', fg: 'var(--color-muted)', numberLabel: 'Number', placeholder: 'Optional' },
};
export const DOC_KIND_ORDER: DocKind[] = ['aadhaar', 'pan', 'licence', 'passport', 'voter', 'insurance', 'certificate', 'other'];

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

export const formatDate = (s: string) => fromISO(s).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

/** Days until expiry (negative = expired); undefined when there's no expiry date. */
export const daysToExpiry = (d: DocItem) => (d.expiryDate ? Math.round((fromISO(d.expiryDate).getTime() - startOfToday().getTime()) / DAY) : undefined);

export type ExpiryState = 'expired' | 'soon' | 'ok' | 'none';
/** "soon" = within 60 days. */
export function expiryState(d: DocItem): ExpiryState {
  const n = d.renewedOn ? undefined : daysToExpiry(d);
  return n === undefined ? 'none' : n < 0 ? 'expired' : n <= 60 ? 'soon' : 'ok';
}

export const expiryLabel = (n: number) => (n < 0 ? `Expired ${-n}d ago` : n === 0 ? 'Expires today' : `Expires in ${n}d`);

/** "1234 5678 9012" → "•••• 9012" */
export function maskNumber(s: string): string {
  const compact = s.replace(/[\s-]/g, '');
  return compact.length <= 4 ? s : `•••• ${compact.slice(-4)}`;
}

export function searchDocs(list: DocItem[], q: string): DocItem[] {
  const n = q.trim().toLowerCase();
  if (!n) return list;
  const compact = n.replace(/[\s-]/g, '');
  return list.filter(
    (d) =>
      [d.title, d.holder, d.number, d.issuer, d.notes, DOC_KINDS[d.kind].label].some((v) => v.toLowerCase().includes(n)) ||
      (compact !== '' && d.number.toLowerCase().replace(/[\s-]/g, '').includes(compact)) ||
      d.files.some((f) => f.name.toLowerCase().includes(n) || !!f.label?.toLowerCase().includes(n)),
  );
}

export const formatBytes = (n: number) => (n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(0)} KB` : `${(n / 1048576).toFixed(1)} MB`);

const COMPRESS_OVER = 1.5 * 1048576;
const MAX_EDGE = 2000;

async function downscale(f: File): Promise<File> {
  if (!f.type.startsWith('image/') || f.type === 'image/gif' || f.type === 'image/svg+xml' || f.size <= COMPRESS_OVER) return f;
  try {
    const bmp = await createImageBitmap(f);
    const scale = Math.min(1, MAX_EDGE / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bmp.width * scale));
    canvas.height = Math.max(1, Math.round(bmp.height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      bmp.close();
      return f;
    }
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    bmp.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85));
    if (!blob || blob.size >= f.size) return f;
    return new File([blob], f.name.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' });
  } catch {
    return f;
  }
}

export const toStoredFile = async (f: File): Promise<StoredFile> => {
  if (f.size > MAX_FILE_BYTES && (!f.type.startsWith('image/') || f.size > MAX_FILE_BYTES * 3)) {
    throw new Error(`${f.name} is larger than ${MAX_FILE_BYTES / 1048576} MB. Choose a smaller file.`);
  }
  const out = await downscale(f);
  return saveFile(out, out.name);
};

const dropFiles = (before: StoredFile[], after: StoredFile[]) => {
  const keep = new Set(after.map((f) => f.id));
  before.filter((f) => !f.data && !keep.has(f.id)).forEach((f) => void deleteFile(f.id));
};

let docs: DocItem[] = [];

const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export const documentsStore = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  getSnapshot: () => docs,
  save(doc: Omit<DocItem, 'id'> & { id?: string }) {
    const prev = docs.find((d) => d.id === doc.id);
    if (prev) dropFiles(prev.files, doc.files);
    if (doc.id && docs.some((d) => d.id === doc.id)) docs = docs.map((d) => (d.id === doc.id ? ({ ...doc, id: doc.id } as DocItem) : d));
    else docs = [{ ...doc, id: crypto.randomUUID() }, ...docs];
    emit();
  },
  toggleFavorite(id: string) {
    docs = docs.map((d) => (d.id === id ? { ...d, favorite: !d.favorite } : d));
    emit();
  },
  remove(id: string) {
    const prev = docs.find((d) => d.id === id);
    if (prev) dropFiles(prev.files, []);
    docs = docs.filter((d) => d.id !== id);
    emit();
  },
  removeDeferred(id: string): () => void {
    const idx = docs.findIndex((d) => d.id === id);
    if (idx < 0) return () => undefined;
    const prev = docs[idx];
    docs = docs.filter((d) => d.id !== id);
    emit();
    const timer = setTimeout(() => dropFiles(prev.files, []), 7000);
    return () => {
      clearTimeout(timer);
      if (docs.some((d) => d.id === id)) return;
      docs = [...docs.slice(0, idx), prev, ...docs.slice(idx)];
      emit();
    };
  },
  renew(id: string, expiryDate: string): string | undefined {
    const prev = docs.find((d) => d.id === id);
    if (!prev) return undefined;
    const next: DocItem = { ...prev, id: crypto.randomUUID(), files: [], issueDate: undefined, expiryDate, renewedOn: undefined, remind: prev.remind };
    const today = new Date().toLocaleDateString('en-CA');
    docs = [next, ...docs.map((d) => (d.id === id ? { ...d, renewedOn: today, remind: false } : d))];
    emit();
    return next.id;
  },
};

export const useDocuments = () => useSyncExternalStore(documentsStore.subscribe, documentsStore.getSnapshot);

const migrating = new Set<string>();

export async function migrateLegacyFiles(id: string) {
  const doc = docs.find((d) => d.id === id);
  if (!doc || migrating.has(id) || !doc.files.some((f) => f.data)) return;
  migrating.add(id);
  try {
    const files: StoredFile[] = [];
    for (const f of doc.files) {
      if (!f.data) {
        files.push(f);
        continue;
      }
      try {
        const ref = await saveFile(await dataUrlToBlob(f.data), f.name, f.id);
        files.push({ ...ref, type: f.type || ref.type });
      } catch {
        files.push(f);
      }
    }
    const current = docs.find((d) => d.id === id);
    if (!current) {
      files.filter((f) => !f.data).forEach((f) => void deleteFile(f.id));
      return;
    }
    docs = docs.map((d) => (d.id === id ? { ...d, files: d.files.map((o) => (o.data ? files.find((n) => n.id === o.id && !n.data) ?? o : o)) } : d));
    emit();
  } finally {
    migrating.delete(id);
  }
}

export function useFileUrl(f: StoredFile) {
  const [url, setUrl] = useState<string | undefined>(f.data);
  useEffect(() => {
    if (f.data) {
      setUrl(f.data);
      return;
    }
    let made: string | undefined;
    let dead = false;
    readFile(f)
      .then((b) => {
        if (dead) return;
        made = URL.createObjectURL(b);
        setUrl(made);
      })
      .catch(() => undefined);
    return () => {
      dead = true;
      if (made) URL.revokeObjectURL(made);
    };
  }, [f.id, f.data]);
  return url;
}

export const shareFile = async (f: StoredFile) => shareStored(f, f.data ? await dataUrlToBlob(f.data) : undefined);
export const openFile = async (f: StoredFile) => openStored(f, f.data ? await dataUrlToBlob(f.data) : undefined);

registerPersisted('documents', { get: () => docs, set: (v: DocItem[]) => { docs = v; emit(); }, subscribe: documentsStore.subscribe });
