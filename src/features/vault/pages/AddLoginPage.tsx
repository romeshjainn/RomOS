import { useRef, useState } from 'react';
import { copySensitive } from '@/services/clipboard';
import { useDirtyGuard, useIsDirty } from '@/app/useDirtyGuard';
import type { ReactNode } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { deleteFile, saveFile } from '@/services/fileStore';
import {
  Check,
  ChevronLeft,
  Copy,
  Eye,
  EyeOff,
  FileText,
  Globe,
  KeyRound,
  Mail,
  Phone,
  Plus,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Star,
  StickyNote,
  Tag,
  Trash2,
  Upload,
  User,
  X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import {
  siApple,
  siCloudflare,
  siDiscord,
  siDropbox,
  siFacebook,
  siFigma,
  siFirebase,
  siGithub,
  siGmail,
  siGoogle,
  siInstagram,
  siNetflix,
  siNgrok,
  siNotion,
  siPaypal,
  siPinterest,
  siReddit,
  siSnapchat,
  siSpotify,
  siStripe,
  siSupabase,
  siTelegram,
  siTiktok,
  siTwitch,
  siVercel,
  siWhatsapp,
  siX,
  siYoutube,
} from 'simple-icons';
import type { SimpleIcon } from 'simple-icons';
import { BrandIcon } from '../components/BrandIcon';
import type { Login } from '../types';
import { vaultStore } from '../vaultStore';
import { useCategories } from '../categories';
import type { CategoryId } from '../categories';
import { LabelManager } from '../components/LabelManager';
import { usePersistReady } from '@/services/persist';
import { confirmSheet, toastUndo } from '@/components/common/Feedback';
import { passwordStrength } from '../utils/strength';
import { FieldError, errorBorder, scrollToFirstError } from '@/components/common/FieldError';

interface Brand {
  keys: string[];
  icon: SimpleIcon;
  url: string;
}

const brands: Brand[] = [
  { keys: ['facebook', 'fb'], icon: siFacebook, url: 'https://facebook.com' },
  { keys: ['instagram', 'insta', 'ig'], icon: siInstagram, url: 'https://instagram.com' },
  { keys: ['gmail'], icon: siGmail, url: 'https://mail.google.com' },
  { keys: ['google'], icon: siGoogle, url: 'https://accounts.google.com' },
  { keys: ['ngrok'], icon: siNgrok, url: 'https://dashboard.ngrok.com' },
  { keys: ['github', 'gh'], icon: siGithub, url: 'https://github.com/login' },
  { keys: ['x', 'twitter'], icon: siX, url: 'https://x.com' },
  { keys: ['netflix'], icon: siNetflix, url: 'https://netflix.com/login' },
  { keys: ['spotify'], icon: siSpotify, url: 'https://spotify.com' },
  { keys: ['youtube', 'yt'], icon: siYoutube, url: 'https://youtube.com' },
  { keys: ['discord'], icon: siDiscord, url: 'https://discord.com/login' },
  { keys: ['reddit'], icon: siReddit, url: 'https://reddit.com' },
  { keys: ['whatsapp'], icon: siWhatsapp, url: 'https://web.whatsapp.com' },
  { keys: ['telegram'], icon: siTelegram, url: 'https://web.telegram.org' },
  { keys: ['snapchat', 'snap'], icon: siSnapchat, url: 'https://accounts.snapchat.com' },
  { keys: ['tiktok'], icon: siTiktok, url: 'https://tiktok.com' },
  { keys: ['pinterest'], icon: siPinterest, url: 'https://pinterest.com' },
  { keys: ['twitch'], icon: siTwitch, url: 'https://twitch.tv' },
  { keys: ['notion'], icon: siNotion, url: 'https://notion.so' },
  { keys: ['dropbox'], icon: siDropbox, url: 'https://dropbox.com' },
  { keys: ['paypal'], icon: siPaypal, url: 'https://paypal.com' },
  { keys: ['stripe'], icon: siStripe, url: 'https://dashboard.stripe.com' },
  { keys: ['vercel'], icon: siVercel, url: 'https://vercel.com/login' },
  { keys: ['cloudflare'], icon: siCloudflare, url: 'https://dash.cloudflare.com' },
  { keys: ['supabase'], icon: siSupabase, url: 'https://supabase.com/dashboard' },
  { keys: ['firebase'], icon: siFirebase, url: 'https://console.firebase.google.com' },
  { keys: ['figma'], icon: siFigma, url: 'https://figma.com' },
  { keys: ['apple', 'icloud'], icon: siApple, url: 'https://appleid.apple.com' },
];

const findBrand = (name: string) => {
  const typed = name.trim().toLowerCase().replace(/\s+/g, '');
  if (!typed) return undefined;
  return (
    brands.find((b) => b.keys.includes(typed)) ??
    (typed.length >= 3 ? brands.find((b) => b.keys.some((k) => k.length >= 3 && k.startsWith(typed))) : undefined)
  );
};

const brandCategory: Record<string, CategoryId> = {
  facebook: 'social',
  instagram: 'social',
  gmail: 'email',
  google: 'email',
  ngrok: 'dev',
  github: 'dev',
  x: 'social',
  netflix: 'entertainment',
  spotify: 'entertainment',
  youtube: 'entertainment',
  discord: 'social',
  reddit: 'social',
  whatsapp: 'social',
  telegram: 'social',
  snapchat: 'social',
  tiktok: 'social',
  pinterest: 'social',
  twitch: 'gaming',
  notion: 'work',
  dropbox: 'work',
  paypal: 'finance',
  stripe: 'finance',
  vercel: 'dev',
  cloudflare: 'dev',
  supabase: 'dev',
  firebase: 'dev',
  figma: 'work',
  apple: 'other',
};

const CHARSETS = {
  upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  lower: 'abcdefghijklmnopqrstuvwxyz',
  numbers: '0123456789',
  symbols: '!@#$%^&*()-_=+[]{}?',
};
type Charset = keyof typeof CHARSETS;

const randomInt = (max: number) => {
  const limit = 0x100000000 - (0x100000000 % max);
  const buf = new Uint32Array(1);
  do crypto.getRandomValues(buf);
  while (buf[0] >= limit);
  return buf[0] % max;
};

const generatePassword = (length: number, on: Record<Charset, boolean>) => {
  const enabled = (Object.keys(CHARSETS) as Charset[]).filter((k) => on[k]).map((k) => CHARSETS[k]);
  const pool = enabled.join('');
  const chars = enabled.map((set) => set[randomInt(set.length)]);
  while (chars.length < length) chars.push(pool[randomInt(pool.length)]);
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
};

const rowClass =
  'flex h-14 min-w-0 items-center gap-3 rounded-lg border border-ink/10 bg-white px-4 shadow-sm';
const rowErr = (invalid: boolean) => `flex h-14 min-w-0 items-center gap-3 rounded-lg border ${errorBorder(invalid)} bg-white px-4 shadow-sm`;
const inputClass = 'min-w-0 grow bg-transparent text-base outline-none! placeholder:text-ink/60';

function Row({ icon: Icon, children, invalid = false }: { icon: LucideIcon; children: ReactNode; invalid?: boolean }) {
  return (
    <div className={rowErr(invalid)}>
      <Icon size={20} strokeWidth={2} className="shrink-0 text-ink/60" />
      {children}
    </div>
  );
}

function Field({ label, error, children }: { label: string; error?: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-xs font-semibold text-ink/70">{label}</span>
      {children}
      <FieldError message={error} />
    </div>
  );
}

interface MultiRowProps {
  icon: LucideIcon;
  label: string;
  placeholder: string;
  type: string;
  values: string[];
  setValues: (values: string[]) => void;
  suggestions?: { value: string; count: number }[];
}

function MultiRow({ icon: Icon, label, placeholder, type, values, setValues, suggestions = [] }: MultiRowProps) {
  const used = values.map((v) => v.trim().toLowerCase());
  const shown = suggestions.filter((x) => !used.includes(x.value.toLowerCase()));
  const pick = (v: string) => {
    const empty = values.findIndex((x) => !x.trim());
    setValues(empty >= 0 ? values.map((x, j) => (j === empty ? v : x)) : [...values, v]);
  };
  return (
    <Field label={label}>
      {values.map((value, i) => (
        <div key={i} className={rowClass}>
          <Icon size={20} strokeWidth={2} className="shrink-0 text-ink/60" />
          <input
            className={inputClass}
            type={type}
            value={value}
            onChange={(e) => setValues(values.map((v, j) => (j === i ? e.target.value : v)))}
            placeholder={placeholder}
            aria-label={`${label} ${i + 1}`}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="next"
            autoComplete={type === 'tel' ? 'tel' : 'email'}
            inputMode={type === 'tel' ? 'tel' : undefined}
          />
          {i === 0 ? (
            <button
              type="button"
              onClick={() => setValues([...values, ''])}
              aria-label={`Add another ${label.toLowerCase()}`}
              className="-mr-2 flex size-11 shrink-0 items-center justify-center rounded-full text-accent-strong"
            >
              <span className="flex size-8 items-center justify-center rounded-full bg-accent-soft">
                <Plus size={18} strokeWidth={2} />
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setValues(values.filter((_, j) => j !== i))}
              aria-label={`Remove ${label.toLowerCase()} ${i + 1}`}
              className="-mr-2 flex size-11 shrink-0 items-center justify-center rounded-full text-ink/70"
            >
              <X size={18} strokeWidth={2} />
            </button>
          )}
        </div>
      ))}
      {shown.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {shown.slice(0, 8).map((x) => (
            <button
              key={x.value}
              type="button"
              onClick={() => pick(x.value)}
              className="flex min-h-11 max-w-full items-center gap-2 rounded-full border border-ink/10 bg-white px-4 text-sm font-semibold"
            >
              <Icon size={14} strokeWidth={2} className="shrink-0 text-ink/60" />
              <span className="truncate">{x.value}</span>
              <span className="shrink-0 text-xs font-medium text-ink/60">{x.count} {x.count === 1 ? 'app' : 'apps'}</span>
            </button>
          ))}
        </div>
      )}
    </Field>
  );
}

const rank = (lists: string[][]) => {
  const map = new Map<string, { value: string; count: number }>();
  for (const list of lists) {
    for (const v of new Set(list.map((x) => x.trim()).filter(Boolean))) {
      const k = v.toLowerCase();
      const cur = map.get(k);
      map.set(k, { value: cur?.value ?? v, count: (cur?.count ?? 0) + 1 });
    }
  }
  return [...map.values()].sort((a, b) => b.count - a.count);
};

function AddLoginPageForm() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const [existing] = useState(() => (id ? vaultStore.getSnapshot().find((l) => l.id === id) : undefined));
  const saving = useRef(false);
  const isEdit = Boolean(id);
  const [name, setName] = useState(existing?.name ?? '');
  const [username, setUsername] = useState(existing?.username ?? '');
  const [password, setPassword] = useState(existing?.password ?? '');
  const [url, setUrl] = useState(existing?.url ?? '');
  const [urlTouched, setUrlTouched] = useState(isEdit);
  const categories = useCategories();
  const [managing, setManaging] = useState(false);
  const [category, setCategory] = useState<CategoryId | null>(existing?.category ?? null);
  const [categoryTouched, setCategoryTouched] = useState(isEdit);
  const [twoFA, setTwoFA] = useState(existing?.twoFA ?? false);
  const [favorite, setFavorite] = useState(existing?.favorite ?? false);
  const [emails, setEmails] = useState(existing?.linkedEmails?.length ? existing.linkedEmails : ['']);
  const [phones, setPhones] = useState(existing?.phones?.length ? existing.phones : ['']);
  const others = vaultStore.getSnapshot().filter((l) => l.id !== id);
  const emailSuggestions = rank(others.map((l) => [...(l.linkedEmails ?? []), ...(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(l.username?.trim() ?? '') ? [l.username] : [])]));
  const phoneSuggestions = rank(others.map((l) => l.phones ?? []));
  const [notes, setNotes] = useState(existing?.notes ?? '');
  const [codes, setCodes] = useState<NonNullable<Login['codes']>>(existing?.codes ?? []);
  const [revealed, setRevealed] = useState(false);
  const [copied, setCopied] = useState(false);
  const [genOpen, setGenOpen] = useState(false);
  const [length, setLength] = useState(16);
  const [sets, setSets] = useState<Record<Charset, boolean>>({ upper: true, lower: true, numbers: true, symbols: true });

  const strength = passwordStrength(password);
  const brand = findBrand(name);
  const icon = brand?.icon ?? (existing && name.trim() === existing.name ? existing.icon : undefined);

  const onNameChange = (value: string) => {
    setName(value);
    const match = findBrand(value);
    if (!urlTouched) setUrl(match ? match.url : '');
    if (!categoryTouched) {
      const suggested = match ? brandCategory[match.keys[0]] : null;
      setCategory(suggested && categories.some((c) => c.id === suggested) ? suggested : null);
    }
  };

  const toggleSet = (key: Charset) => {
    const next = { ...sets, [key]: !sets[key] };
    if (Object.values(next).some(Boolean)) setSets(next);
  };

  const copyPassword = async () => {
    try {
      await copySensitive(password);
    } catch {
      return;
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const [formError, setFormError] = useState('');
  const [errors, setErrors] = useState<{ name?: string; username?: string; password?: string }>({});
  const clearError = (k: 'name' | 'username' | 'password') => setErrors((e) => (e[k] ? { ...e, [k]: undefined } : e));

  const addFiles = async (files: FileList | null) => {
    if (!files) return;
    setFormError('');
    const res = await Promise.allSettled(Array.from(files).filter((f) => f.type === 'application/pdf').map((f) => saveFile(f, f.name)));
    const added = res.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []));
    const failed = res.find((r): r is PromiseRejectedResult => r.status === 'rejected');
    if (failed) setFormError((failed.reason as Error).message);
    setCodes((c) => [...c, ...added]);
  };

  const removeCode = (c: NonNullable<Login['codes']>[number]) => {
    setCodes((list) => list.filter((x) => x !== c));
    if (c.id && !existing?.codes?.some((x) => x.id === c.id)) void deleteFile(c.id);
  };

  const save = () => {
    if (saving.current) return;
    const required = {
      name: name.trim() ? undefined : 'Name is required',
      username: username.trim() ? undefined : 'Username or email is required',
      password: password ? undefined : 'Password is required',
    };
    if (required.name || required.username || required.password) {
      setErrors(required);
      scrollToFirstError();
      return;
    }
    const badEmail = emails.map((e) => e.trim()).find((e) => e && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e));
    if (badEmail) return setFormError(`"${badEmail}" isn't a valid email`);
    const badPhone = phones.map((p) => p.trim()).find((p) => p && !(/^\+?[\d\s()-]+$/.test(p) && p.replace(/\D/g, '').length >= 7 && p.replace(/\D/g, '').length <= 15));
    if (badPhone) return setFormError(`"${badPhone}" isn't a valid phone number`);
    setFormError('');
    const site = url.trim();
    const login: Login = {
      id: existing?.id ?? crypto.randomUUID(),
      createdAt: existing?.createdAt ?? Date.now(),
      name: name.trim(),
      username,
      password,
      url: site && !/^https?:\/\//.test(site) ? `https://${site}` : site,
      twoFA,
      favorite,
      icon,
      category: category ?? undefined,
      linkedEmails: emails.map((e) => e.trim()).filter(Boolean),
      phones: phones.map((p) => p.trim()).filter(Boolean),
      notes,
      codes,
    };
    saving.current = true;
    if (existing) vaultStore.update(login);
    else vaultStore.add(login);
    navigate('/vault');
  };

  const remove = async () => {
    if (!existing || saving.current) return;
    const ok = await confirmSheet({
      title: `Delete ${existing.name || 'this login'}?`,
      message: 'You can undo this for a few seconds.',
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!ok || saving.current) return;
    saving.current = true;
    const restore = vaultStore.removeWithUndo(existing.id);
    toastUndo(`Deleted ${existing.name || 'login'}`, restore);
    navigate('/vault');
  };

  const setLabels: Record<Charset, string> = { upper: 'A–Z', lower: 'a–z', numbers: '0–9', symbols: '#@!' };

  const guardedBack = useDirtyGuard(useIsDirty({ name, username, password, url, category, twoFA, favorite, emails, phones, notes, codes }), () => {
    codes.forEach((c) => {
      if (c.id && !existing?.codes?.some((x) => x.id === c.id)) void deleteFile(c.id);
    });
    navigate('/vault');
  });
  if (id && !existing) return <Navigate to="/vault" replace />;

  return (
    <div className="relative mx-auto h-dvh max-w-[430px] overflow-hidden bg-canvas text-ink">
      <div className="pointer-events-none absolute -right-20 -top-28 size-80 rounded-full bg-accent-soft opacity-80 blur-3xl" />
      <div className="pointer-events-none absolute -left-28 top-64 size-72 rounded-full bg-mod-notes/15 opacity-70 blur-3xl" />

      <div
        onFocus={(e) => {
          const t = e.target;
          if (t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement) setTimeout(() => t.scrollIntoView({ block: 'center', behavior: 'smooth' }), 300);
        }}
        className="relative h-full overflow-y-auto pb-[calc(160px+env(safe-area-inset-bottom))] [scrollbar-width:none]"
      >
        <header className="grid grid-cols-[44px_1fr_44px] items-center gap-4 px-6 pt-6">
          <button
            onClick={guardedBack}
            aria-label="Back to Vault"
            className="flex size-11 items-center justify-center rounded-full border border-ink/10 bg-white shadow-sm"
          >
            <ChevronLeft size={22} strokeWidth={2} />
          </button>
          <h1 className="text-center font-display text-title font-semibold tracking-[-0.8px]">{isEdit ? 'Edit login' : 'New login'}</h1>
          <button
            type="button"
            onClick={() => setFavorite((f) => !f)}
            aria-label={favorite ? 'Remove from favorites' : 'Add to favorites'}
            aria-pressed={favorite}
            className={`flex size-11 items-center justify-center rounded-full border transition-colors ${
              favorite ? 'border-warn/50 bg-warn/20 text-warn-text' : 'border-ink/10 bg-white text-ink'
            }`}
          >
            <Star size={20} strokeWidth={2} fill={favorite ? 'currentColor' : 'none'} />
          </button>
        </header>

        <div className="flex flex-col gap-3 px-6 pt-6">
          <Field label="Name" error={errors.name}>
          <div className="flex items-center gap-3">
            <BrandIcon icon={icon} size={56} />
            <div className={`${rowErr(!!errors.name)} grow`}>
              <Tag size={20} strokeWidth={2} className="shrink-0 text-ink/60" />
              <input
                className={inputClass}
                value={name}
                onChange={(e) => {
                  onNameChange(e.target.value);
                  clearError('name');
                }}
                placeholder="Name, e.g. Instagram"
                aria-label="Name"
                enterKeyHint="next"
                autoFocus
              />
              {brand && <span className="shrink-0 text-xs font-semibold text-ok-text">Detected</span>}
            </div>
          </div>
          </Field>

          <Field label="Username or email" error={errors.username}>
          <Row icon={User} invalid={!!errors.username}>
            <input
              className={inputClass}
              value={username}
              onChange={(e) => {
                setUsername(e.target.value);
                clearError('username');
              }}
              placeholder="Username or email"
              aria-label="Username or email"
              autoCapitalize="none"
              autoComplete="username"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="next"
            />
          </Row>
          </Field>

          <Field label="Password" error={errors.password}>
          <div className={rowErr(!!errors.password)}>
              <KeyRound size={20} strokeWidth={2} className="shrink-0 text-ink/60" />
              <input
                className={inputClass}
                type={revealed ? 'text' : 'password'}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  clearError('password');
                }}
                placeholder="Password"
                aria-label="Password"
                autoComplete="new-password"
                autoCorrect="off"
                spellCheck={false}
              />
              <button
                type="button"
                onClick={copyPassword}
                disabled={!password}
                aria-label={copied ? 'Password copied' : 'Copy password'}
                className={`flex size-11 shrink-0 items-center justify-center transition-colors disabled:opacity-30 ${copied ? 'text-ok-text' : 'text-ink/70'}`}
              >
                {copied ? <Check size={20} strokeWidth={2} /> : <Copy size={20} strokeWidth={2} />}
              </button>
              <button
                type="button"
                onClick={() => setRevealed((r) => !r)}
                aria-label={revealed ? 'Hide password' : 'Show password'}
                className="flex size-11 shrink-0 items-center justify-center text-ink/70"
              >
                {revealed ? <EyeOff size={20} strokeWidth={2} /> : <Eye size={20} strokeWidth={2} />}
              </button>
          </div>
          </Field>

          {password && (
            <div className="-mt-1 flex items-center gap-3" aria-live="polite">
              <div className="flex h-1.5 grow gap-1">
                {[1, 2, 3, 4].map((n) => (
                  <span
                    key={n}
                    className="h-full grow rounded-full transition-colors"
                    style={{ background: n <= strength.level ? strength.color : 'color-mix(in srgb, var(--color-ink) 12%, transparent)' }}
                  />
                ))}
              </div>
              <span className="w-14 text-right text-xs font-semibold" style={{ color: strength.color }}>{strength.label}</span>
            </div>
          )}

          <div className="-mt-1 flex gap-3">
            <button
              type="button"
              onClick={() => {
                setPassword(generatePassword(length, sets));
                clearError('password');
                setRevealed(true);
              }}
              className="flex h-12 grow items-center justify-center gap-2 rounded-lg bg-accent-soft text-sm font-semibold text-accent-strong"
            >
              <Sparkles size={18} strokeWidth={2} />
              Generate password
            </button>
            <button
              type="button"
              onClick={() => setGenOpen((o) => !o)}
              aria-expanded={genOpen}
              aria-label="Generator settings"
              className={`flex size-12 shrink-0 items-center justify-center rounded-lg transition-colors ${
                genOpen ? 'bg-ink text-white' : 'border border-ink/10 bg-white text-ink'
              }`}
            >
              <SlidersHorizontal size={20} strokeWidth={2} />
            </button>
          </div>

          {genOpen && (
            <div className="flex flex-col gap-3 rounded-lg border border-ink/10 bg-white p-4">
              <div className="flex items-center gap-3">
                <span className="text-sm font-semibold">Length</span>
                <input
                  type="range"
                  min={8}
                  max={64}
                  value={length}
                  onChange={(e) => setLength(Number(e.target.value))}
                  aria-label="Password length"
                  className="h-6 min-w-0 grow accent-accent-strong"
                />
                <span className="w-8 text-right font-display text-sm font-semibold">{length}</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {(Object.keys(CHARSETS) as Charset[]).map((k) => (
                  <button
                    key={k}
                    type="button"
                    role="switch"
                    aria-checked={sets[k]}
                    aria-label={`Include ${k === 'upper' ? 'uppercase letters' : k === 'lower' ? 'lowercase letters' : k}`}
                    onClick={() => toggleSet(k)}
                    className={`h-11 min-w-16 rounded-full px-4 text-sm font-semibold transition-colors ${
                      sets[k] ? 'bg-ink text-white' : 'bg-canvas text-ink/70 shadow-[inset_0_0_0_1px_rgba(17,17,19,0.1)]'
                    }`}
                  >
                    {setLabels[k]}
                  </button>
                ))}
              </div>
            </div>
          )}

          <Field label="Website">
          <Row icon={Globe}>
            <input
              className={inputClass}
              value={url}
              onChange={(e) => {
                setUrl(e.target.value);
                setUrlTouched(true);
              }}
              placeholder="Website"
              aria-label="Website"
              autoCapitalize="none"
              inputMode="url"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="done"
            />
          </Row>
          </Field>

          <div className="flex flex-col gap-2">
            <span className="text-xs font-semibold text-ink/70">Label</span>
            <div className="-mx-6 flex gap-2 overflow-x-auto px-6 [scrollbar-width:none]">
              {categories.map((c) => {
                const on = category === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => {
                      setCategory(on ? null : c.id);
                      setCategoryTouched(true);
                    }}
                    className="flex h-11 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors"
                    style={on ? { background: c.fg, color: 'var(--color-surface)' } : { background: c.bg, color: c.fg }}
                  >
                    <c.icon size={16} strokeWidth={2} />
                    {c.label}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => setManaging(true)}
                className="flex h-11 shrink-0 items-center gap-2 rounded-full border-2 border-dashed border-ink/15 px-4 text-sm font-semibold text-ink/70"
              >
                <Plus size={16} strokeWidth={2} />
                Add / edit
              </button>
            </div>
          </div>

          <MultiRow icon={Mail} label="Linked email" placeholder="Linked email" type="email" values={emails} setValues={setEmails} suggestions={emailSuggestions} />
          <MultiRow icon={Phone} label="Mobile number" placeholder="Mobile number" type="tel" values={phones} setValues={setPhones} suggestions={phoneSuggestions} />

          <div className={`${rowClass} justify-between`}>
            <span className="flex items-center gap-3 text-sm">
              <ShieldCheck size={20} strokeWidth={2} className="text-ink/60" />
              Two-factor authentication
            </span>
            <button
              role="switch"
              aria-checked={twoFA}
              aria-label="Two-factor authentication enabled"
              onClick={() => setTwoFA((v) => !v)}
              className="flex h-11 min-w-12 shrink-0 items-center justify-center"
            >
              <span className={`relative h-7 w-12 rounded-full transition-colors ${twoFA ? 'bg-ok' : 'bg-ink/20'}`}>
                <span className={`absolute top-0.5 size-6 rounded-full bg-white shadow transition-transform ${twoFA ? 'translate-x-[22px]' : 'translate-x-0.5'}`} />
              </span>
            </button>
          </div>

          <Field label="Notes">
            <div className={`${rowClass} h-auto items-start py-4`}>
              <StickyNote size={20} strokeWidth={2} className="mt-0.5 shrink-0 text-ink/60" />
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Security questions, hints, anything to remember"
                aria-label="Notes"
                rows={2}
                className={`${inputClass} resize-none`}
              />
            </div>
          </Field>

          <Field label="Codes & tokens">
            <label className="flex h-14 cursor-pointer items-center gap-3 rounded-lg border-2 border-dashed border-ink/15 px-4">
              <Upload size={20} strokeWidth={2} className="shrink-0 text-accent-strong" />
              <span className="grow text-sm font-semibold">Upload backup codes (PDF)</span>
              <input
                type="file"
                accept="application/pdf"
                multiple
                className="sr-only"
                onChange={(e) => {
                  void addFiles(e.target.files);
                  e.target.value = '';
                }}
              />
            </label>
          </Field>

          {codes.length > 0 && (
            <ul className="flex flex-wrap gap-2">
              {codes.map((c) => (
                <li key={c.id ?? c.url ?? c.name} className="flex h-11 max-w-full items-center gap-2 rounded-full bg-mod-events/15 pl-3 pr-1 text-xs font-semibold text-mod-events">
                  <FileText size={16} strokeWidth={2} className="shrink-0" />
                  <span className="truncate">{c.name}</span>
                  <button
                    onClick={() => removeCode(c)}
                    aria-label={`Remove ${c.name}`}
                    className="flex size-11 shrink-0 items-center justify-center rounded-full"
                  >
                    <X size={16} strokeWidth={2} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="absolute inset-x-0 bottom-0 flex flex-col gap-2 px-6 pb-[calc(24px+env(safe-area-inset-bottom))] pt-10">
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-canvas via-canvas/90 to-transparent backdrop-blur-md [mask-image:linear-gradient(to_top,black_70%,transparent)]" />
        {formError && (
          <p role="alert" className="relative text-center text-xs text-danger">
            {formError}
          </p>
        )}
        <div className="relative flex gap-3">
        {isEdit && (
          <button
            onClick={remove}
            className="flex h-14 shrink-0 items-center justify-center gap-2 rounded-full bg-danger/15 px-6 text-sm font-semibold text-danger"
          >
            <Trash2 size={18} strokeWidth={2} />
            Delete
          </button>
        )}
        <button
          onClick={save}
          className="h-14 grow rounded-full bg-ink text-sm font-semibold text-white shadow-card"
        >
          {isEdit ? 'Save changes' : 'Save login'}
        </button>
        </div>
      </div>

      {managing && (
        <LabelManager
          onClose={() => setManaging(false)}
          onCreated={(id) => {
            setCategory(id);
            setCategoryTouched(true);
          }}
        />
      )}
    </div>
  );
}

export default function AddLoginPage() {
  const ready = usePersistReady();
  const { id } = useParams();
  if (id && !ready) return null;
  return <AddLoginPageForm />;
}
