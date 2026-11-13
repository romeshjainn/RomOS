import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Camera, Check, Delete } from 'lucide-react';
import { Avatar } from '@/features/settings/components/Avatar';
import { setupPin, weakPinReason } from '@/features/lock';
import { RestoreFromBackup } from '@/features/backup/RestoreFromBackup';
import { getPin } from '@/features/settings/settingsStore';
import { NAME_MAX, imageToAvatar, profileStore } from '@/features/settings/profileStore';

const LEN = 6;

function Dots({ value, active, ok, invalid = false }: { value: string; active: boolean; ok: boolean; invalid?: boolean }) {
  return (
    <div className={`flex h-12 items-center justify-center gap-3 rounded-2xl border px-4 transition-colors ${invalid ? 'border-danger bg-white' : active ? 'border-ink/30 bg-white shadow-card' : 'border-ink/10 bg-white/60'}`}>
      {Array.from({ length: LEN }).map((_, i) => (
        <span key={i} className={`size-3 rounded-full border-2 transition-colors ${i < value.length ? (ok ? 'border-ok bg-ok' : 'border-ink bg-ink') : 'border-ink/20'}`} />
      ))}
    </div>
  );
}

export default function SetupPage() {
  const navigate = useNavigate();
  const hasPin = !!getPin();
  const [name, setName] = useState('');
  const [photo, setPhoto] = useState<string>();
  const [pin, setPin] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const editingConfirm = pin.length === LEN;
  const matches = pin.length === LEN && confirm === pin;
  const ready = name.trim().length > 0 && (hasPin || matches);
  const [tried, setTried] = useState(false);
  const nameErr = tried && !name.trim() ? 'Name is required' : '';
  const pinErr = tried && !hasPin && !matches ? (pin.length < LEN ? `Set a ${LEN}-digit PIN` : 'Confirm your PIN') : '';

  const press = (d: string) => {
    setError('');
    if (!editingConfirm) {
      const next = pin + d;
      const weak = next.length === LEN ? weakPinReason(next) : null;
      if (weak) {
        setPin('');
        return setError(weak);
      }
      return setPin(next);
    }
    const next = confirm + d;
    if (next.length === LEN && next !== pin) {
      setConfirm('');
      return setError('PINs did not match. Try again.');
    }
    setConfirm(next);
  };
  const del = () => {
    setError('');
    if (editingConfirm && confirm.length > 0) return setConfirm((c) => c.slice(0, -1));
    setConfirm('');
    setPin((p) => p.slice(0, -1));
  };

  const pressRef = useRef(press);
  const delRef = useRef(del);
  pressRef.current = press;
  delRef.current = del;
  useEffect(() => {
    if (hasPin) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).matches('input, textarea')) return;
      if (/^[0-9]$/.test(e.key)) pressRef.current(e.key);
      else if (e.key === 'Backspace') delRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [hasPin]);

  const pickPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      setPhoto(await imageToAvatar(file));
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not use that image');
    }
  };

  const [saving, setSaving] = useState(false);
  const finish = async () => {
    setTried(true);
    if (!ready || saving) return;
    setSaving(true);
    if (!hasPin) await setupPin(pin);
    profileStore.save({ name, photo });
    navigate('/', { replace: true });
  };

  return (
    <div className="relative mx-auto flex h-dvh max-w-[430px] flex-col overflow-hidden bg-canvas text-ink">
      <div className="pointer-events-none absolute -right-20 -top-28 size-80 rounded-full bg-accent-soft opacity-80 blur-3xl" />
      <div className="pointer-events-none absolute -left-28 top-80 size-72 rounded-full bg-mod-notes/15 opacity-70 blur-3xl" />

      <div className="relative grow overflow-y-auto px-6 pb-4 pt-10 [scrollbar-width:none]">
        <h1 className="font-display text-title font-semibold tracking-[-0.8px]">Welcome to RomOS</h1>
        <p className="mt-1 text-sm text-ink/70">Set up your space in one go.</p>
        {!hasPin && <RestoreFromBackup onDone={() => navigate('/', { replace: true })} />}

        <div className="mt-8 flex items-center gap-4">
          <input ref={fileRef} type="file" accept="image/*" onChange={pickPhoto} className="hidden" />
          <button aria-label="Add a profile picture" onClick={() => fileRef.current?.click()} className="relative shrink-0">
            <Avatar name={name || ' '} photo={photo} size={80} className="bg-accent-strong text-white shadow-accent" />
            <span className="absolute -bottom-1 -right-1 flex size-8 items-center justify-center rounded-full border-2 border-canvas bg-ink text-white">
              <Camera size={14} strokeWidth={2} />
            </span>
          </button>
          <label className={`flex h-14 min-w-0 grow items-center rounded-full border bg-white px-5 shadow-card transition-colors focus-within:border-accent-strong/60 ${nameErr ? 'border-danger' : 'border-ink/10'}`}>
            <input
              value={name}
              maxLength={NAME_MAX}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your name"
              aria-label="Your name"
              className="min-w-0 grow bg-transparent text-base outline-none focus-visible:outline-none! placeholder:text-ink/50"
            />
          </label>
        </div>
        {nameErr ? <p className="mt-2 pl-1 text-xs font-medium text-danger" role="alert">{nameErr}</p> : <p className="mt-2 pl-1 text-xs text-ink/60">Picture is optional.</p>}

        {!hasPin && (
          <section className="mt-8">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <span className="mb-2 block px-1 text-xs font-semibold uppercase tracking-[0.8px] text-ink/70">PIN</span>
                <Dots value={pin} active={!editingConfirm} ok={pin.length === LEN} invalid={!!pinErr && pin.length < LEN} />
              </div>
              <div>
                <span className="mb-2 block px-1 text-xs font-semibold uppercase tracking-[0.8px] text-ink/70">Confirm</span>
                <Dots value={confirm} active={editingConfirm} ok={matches} invalid={!!pinErr && pin.length === LEN} />
              </div>
            </div>
            <p className="mt-2 h-5 px-1 text-xs font-semibold text-danger" role="alert">{error || pinErr}</p>

            <div className="mt-1 grid grid-cols-3 gap-2">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
                <button key={d} onClick={() => press(d)} className="h-12 rounded-2xl bg-white text-lg font-semibold shadow-card active:bg-ink/10">
                  {d}
                </button>
              ))}
              <span />
              <button onClick={() => press('0')} className="h-12 rounded-2xl bg-white text-lg font-semibold shadow-card active:bg-ink/10">0</button>
              <button aria-label="Delete" onClick={del} className="flex h-12 items-center justify-center rounded-2xl bg-white shadow-card active:bg-ink/10">
                <Delete size={20} strokeWidth={2} />
              </button>
            </div>
          </section>
        )}
        {hasPin && error && <p className="mt-3 text-xs font-semibold text-danger" role="alert">{error}</p>}
      </div>

      <div className="relative px-6 pb-[calc(24px+env(safe-area-inset-bottom))] pt-2">
        <button
          disabled={saving}
          onClick={finish}
          className="flex h-14 w-full items-center justify-center gap-2 rounded-full bg-ink text-base font-semibold text-white shadow-[0_6px_16px_rgba(17,17,19,0.25),inset_0_1px_0_rgba(255,255,255,0.25)] transition-opacity disabled:opacity-40"
        >
          {ready && <Check size={20} strokeWidth={2.5} />}
          Get started
        </button>
      </div>
    </div>
  );
}
