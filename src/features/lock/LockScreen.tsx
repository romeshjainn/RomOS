import { useCallback, useEffect, useRef, useState } from 'react';
import { Fingerprint, Lock } from 'lucide-react';
import { eraseAll } from '@/features/settings/settingsStore';
import {
  biometricAvailable, biometricEnabled, clearFails, getFails, hasPin, isNative, lockRecordDamaged, recordFail, setupPin, unlockWithBiometric, verifyPin, weakPinReason,
} from './lockService';

export function LockScreen({ onUnlock }: { onUnlock: () => void }) {
  const [setup] = useState(() => !hasPin());
  const [damaged] = useState(() => lockRecordDamaged());
  const [pin, setPin] = useState('');
  const [first, setFirst] = useState('');
  const [error, setError] = useState('');
  const [shake, setShake] = useState(false);
  const [busy, setBusy] = useState(false);
  const [until, setUntil] = useState(() => getFails().until);
  const [now, setNow] = useState(() => Date.now());
  const [bio, setBio] = useState(() => hasPin() && biometricEnabled() && isNative());
  const [usePin, setUsePin] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const remaining = Math.max(0, Math.ceil((until - now) / 1000));

  useEffect(() => {
    if (until <= Date.now()) return;
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, [until]);

  const tryBio = useCallback(async () => {
    if (await unlockWithBiometric()) {
      clearFails();
      onUnlock();
    }
  }, [onUnlock]);

  useEffect(() => {
    if (setup || !biometricEnabled()) {
      setBio(false);
      return;
    }
    void biometricAvailable().then((ok) => {
      setBio(ok);
      if (ok && getFails().until <= Date.now()) void tryBio();
    });
  }, [setup, tryBio]);

  const fail = (msg: string) => {
    setError(msg);
    setShake(true);
    setTimeout(() => setShake(false), 450);
  };

  const submit = async (value: string) => {
    setPin('');
    if (setup) {
      if (!first) {
        const weak = weakPinReason(value);
        return weak ? fail(weak) : setFirst(value);
      }
      if (value !== first) {
        setFirst('');
        return fail('PINs did not match. Start again.');
      }
      setBusy(true);
      try {
        await setupPin(value);
      } catch {
        setBusy(false);
        setFirst('');
        return fail('Could not set up the PIN. Try again.');
      }
      return onUnlock();
    }
    setBusy(true);
    let ok = false;
    try {
      ok = await verifyPin(value);
    } finally {
      setBusy(false);
    }
    if (ok) {
      clearFails();
      return onUnlock();
    }
    const f = recordFail();
    setNow(Date.now());
    setUntil(f.until);
    fail(f.until ? 'Too many attempts' : 'Wrong PIN');
  };

  const onType = (raw: string) => {
    if (busy || remaining > 0) return;
    const next = raw.replace(/\D/g, '').slice(0, 6);
    setError('');
    setPin(next);
    if (next.length === 6) void submit(next);
  };

  const showBio = bio && !usePin;

  useEffect(() => {
    if (!busy && remaining === 0 && !showBio) inputRef.current?.focus();
  }, [busy, remaining, first, showBio]);

  const title = setup ? (first ? 'Confirm your PIN' : 'Create a PIN') : 'RomOS is locked';
  const sub = setup
    ? first ? 'Enter the same 6 digits again.' : 'Choose 6 digits to protect RomOS.'
    : showBio ? 'Use your fingerprint to unlock'
    : remaining > 0 ? `Try again in ${remaining}s` : 'Enter your PIN to unlock';

  return (
    <div role="dialog" aria-modal="true" aria-label="Locked" className="fixed inset-0 z-[100] bg-canvas text-ink">
      <div className="relative mx-auto flex h-full max-w-[430px] flex-col justify-center overflow-hidden px-6">
        <div className="pointer-events-none absolute -right-20 -top-28 size-80 rounded-full bg-accent-soft opacity-80 blur-3xl" />
        <div className="relative">
          <div className="mx-auto mb-6 flex size-16 items-center justify-center rounded-lg bg-accent">
            <Lock size={28} strokeWidth={2} />
          </div>
          <h1 className="mb-2 text-center font-display text-2xl font-semibold tracking-[-0.5px]">{title}</h1>
          <p aria-live="polite" className="mb-6 text-center text-sm text-ink/70">{sub}</p>
          {showBio && (
            <div className="flex flex-col items-center gap-3">
              <button aria-label="Unlock with fingerprint" onClick={() => void tryBio()} className="mb-2 flex size-24 items-center justify-center rounded-full bg-accent-soft text-accent-strong active:bg-ink/10">
                <Fingerprint size={48} strokeWidth={1.75} />
              </button>
              <button onClick={() => setUsePin(true)} className="flex min-h-11 items-center justify-center rounded-full px-6 text-sm font-semibold text-ink/80 active:bg-ink/10">
                Use PIN instead
              </button>
            </div>
          )}
          {!showBio && (<>
          <div
            role="button"
            tabIndex={0}
            className="mb-2 flex justify-center gap-4"
            aria-label={`Enter PIN, ${pin.length} of 6 digits entered`}
            onKeyDown={(e) => e.key === 'Enter' && inputRef.current?.focus()}
            style={shake ? { animation: 'lock-shake 0.4s' } : undefined}
            onClick={() => inputRef.current?.focus()}
          >
            {Array.from({ length: 6 }).map((_, i) => (
              <span key={i} className={`size-3.5 rounded-full border-2 ${error ? 'border-danger' : i < pin.length ? 'border-ink' : 'border-ink/20'} ${i < pin.length ? (error ? 'bg-danger' : 'bg-ink') : ''}`} />
            ))}
          </div>
          <p className="mb-4 h-5 text-center text-xs font-semibold text-danger" role="alert">{error}</p>
          <input
            ref={inputRef}
            value={pin}
            onChange={(e) => onType(e.target.value)}
            inputMode="numeric"
            pattern="[0-9]*"
            enterKeyHint="done"
            autoComplete="off"
            autoFocus
            aria-label="PIN"
            className="absolute size-px opacity-0"
          />
          {damaged && (
            <button
              onClick={() => window.confirm('RomOS lock data is damaged. Erase everything on this device and start over?') && void eraseAll()}
              className="mx-auto mt-4 flex min-h-11 items-center justify-center rounded-full bg-danger/15 px-6 text-sm font-semibold text-danger"
            >
              Lock data damaged: erase and start over
            </button>
          )}
          {bio && (
            <button onClick={() => { setUsePin(false); void tryBio(); }} className="mx-auto flex min-h-12 items-center justify-center gap-2 rounded-full px-6 text-sm font-semibold text-accent-strong active:bg-ink/10">
              <Fingerprint size={22} strokeWidth={2} />
              Use fingerprint
            </button>
          )}
          </>)}
        </div>
      </div>
    </div>
  );
}
