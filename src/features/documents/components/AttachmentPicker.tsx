import { useRef, useState } from 'react';
import { FileText, ImagePlus, Loader2, X } from 'lucide-react';
import { formatBytes, toStoredFile, useFileUrl } from '../data';
import type { StoredFile } from '../types';

const LABELS = ['Front', 'Back', 'Other'];
const nextLabel = (l?: string) => {
  const i = l ? LABELS.indexOf(l) : -1;
  return i + 1 < LABELS.length ? LABELS[i + 1] : undefined;
};

function Thumb({ f }: { f: StoredFile }) {
  const url = useFileUrl(f);
  return url ? <img src={url} alt="" className="size-full object-cover" /> : null;
}

export function AttachmentPicker({ files, onChange, onOpen }: { files: StoredFile[]; onChange: (f: StoredFile[]) => void; onOpen?: (f: StoredFile) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const pick = async (list: FileList | null) => {
    if (!list?.length) return;
    setBusy(true);
    setError('');
    try {
      const res = await Promise.allSettled(Array.from(list).map(toStoredFile));
      const added = res.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []));
      const failed = res.find((r): r is PromiseRejectedResult => r.status === 'rejected');
      if (failed) setError((failed.reason as Error).message);
      if (added.length) onChange([...files, ...added]);
    } finally {
      setBusy(false);
      if (ref.current) ref.current.value = '';
    }
  };

  return (
    <>
    <div className="grid grid-cols-3 gap-3">
      {files.map((f) => (
        <div key={f.id} className="relative flex flex-col gap-1">
          <button type="button" onClick={() => onOpen?.(f)} aria-label={`Open ${f.name}`} className="flex aspect-[1.4] items-center justify-center overflow-hidden rounded-lg border border-ink/10 bg-canvas">
            {f.type.startsWith('image/') ? (
              <Thumb f={f} />
            ) : (
              <span className="flex max-w-full flex-col items-center gap-1 p-1.5 text-xs text-ink/70">
                <FileText size={24} strokeWidth={2} />
                <span className="max-w-full truncate">{f.name}</span>
              </span>
            )}
          </button>
          {f.label && <span className="pointer-events-none absolute left-1 top-1 rounded-full bg-ink/70 px-2 py-0.5 text-xs font-semibold text-white">{f.label}</span>}
          <span className="text-center text-xs text-ink/70">{formatBytes(f.size)}</span>
          <button type="button" aria-label={f.label ? `Change label for ${f.name}, currently ${f.label}` : `Add label for ${f.name}`} onClick={() => onChange(files.map((x) => (x.id === f.id ? { ...x, label: nextLabel(x.label) } : x)))} className="flex min-h-11 items-center justify-center rounded-lg bg-canvas text-xs font-semibold text-ink/70">
            {f.label ?? 'Add label'}
          </button>
          <button type="button" aria-label={`Remove ${f.name}`} onClick={() => onChange(files.filter((x) => x.id !== f.id))} className="absolute -right-1 -top-1 flex size-11 items-center justify-center">
            <span className="flex size-6 items-center justify-center rounded-full bg-ink/60 text-white">
              <X size={14} strokeWidth={2} />
            </span>
          </button>
        </div>
      ))}
      <button type="button" onClick={() => ref.current?.click()} disabled={busy} className="flex aspect-[1.4] flex-col items-center justify-center gap-1 rounded-lg border-[1.5px] border-dashed border-ink/25 bg-canvas text-xs font-semibold text-ink/70">
        {busy ? <Loader2 size={22} className="animate-spin" /> : <ImagePlus size={22} strokeWidth={2} />}
        <span>{busy ? 'Adding…' : 'Photo / PDF'}</span>
      </button>
      <input ref={ref} type="file" accept="image/*,application/pdf" multiple hidden onChange={(e) => void pick(e.target.files)} />
    </div>
    {error && <p role="alert" className="pt-2 text-xs text-danger">{error}</p>}
    </>
  );
}
