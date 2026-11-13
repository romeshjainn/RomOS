import { useEffect, useRef, useState } from 'react';
import { restoreFromBackup } from '@/features/lock/lockService';
import { profileStore } from '@/features/settings/profileStore';
import { findBackupText } from './backupStore';

export function RestoreFromBackup({ onDone }: { onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState<string | null>(null);
  const [archives, setArchives] = useState<File[]>([]);
  const [found, setFound] = useState(false);
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    void findBackupText().then((t) => {
      setText(t);
      setFound(!!t);
    });
  }, []);

  const pick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files ?? []);
    e.target.value = '';
    const f = picked.find((x) => /\.json$/i.test(x.name)) ?? picked[0];
    if (!f) return;
    setArchives(picked.filter((x) => x !== f));
    setText(await f.text());
    setFound(true);
    setError('');
  };

  const submit = async (value: string) => {
    if (!text || busy) return;
    setBusy(true);
    try {
      await restoreFromBackup(text, value, archives);
      try {
        const p = JSON.parse(localStorage.getItem('romos.profile') ?? 'null');
        if (p && typeof p.name === 'string') profileStore.save(p);
      } catch {
        /* ignore */
      }
      onDone();
    } catch (e) {
      setPin('');
      setError(e instanceof Error ? e.message : 'Restore failed');
    } finally {
      setBusy(false);
    }
  };

  const onType = (raw: string) => {
    const next = raw.replace(/\D/g, '').slice(0, 6);
    setError('');
    setPin(next);
    if (next.length === 6) void submit(next);
  };

  return (
    <div className="mt-6">
      <input ref={fileRef} type="file" multiple accept="application/json,.json,.romosfiles" onChange={pick} className="hidden" />
      {!open ? (
        <button onClick={() => setOpen(true)} className="px-1 text-sm font-semibold text-accent-strong">
          {found ? 'Backup found · Restore it' : 'Restore from a backup'}
        </button>
      ) : (
        <div className="rounded-2xl border border-ink/10 bg-white p-4 shadow-card">
          <p className="text-sm font-semibold">{text ? 'Enter the PIN you used for this backup' : 'No backup file found on this phone'}</p>
          {text ? (
            <input
              value={pin}
              onChange={(e) => onType(e.target.value)}
              inputMode="numeric"
              pattern="[0-9]*"
              enterKeyHint="done"
              autoComplete="off"
              autoFocus
              aria-label="Backup PIN"
              placeholder="6-digit PIN"
              disabled={busy}
              className={`mt-3 h-12 w-full rounded-xl border bg-canvas px-4 text-base tracking-[0.4em] outline-none ${error ? 'border-danger' : 'border-ink/10'}`}
            />
          ) : null}
          <p className="mt-2 min-h-5 text-xs font-semibold text-danger" role="alert">{error}</p>
          <button onClick={() => fileRef.current?.click()} className="mt-1 text-sm font-semibold text-accent-strong">
            Choose a backup file
          </button>
        </div>
      )}
    </div>
  );
}
