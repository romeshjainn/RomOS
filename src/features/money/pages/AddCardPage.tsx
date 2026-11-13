import { useState } from 'react';
import { useDirtyGuard, useIsDirty } from '@/app/useDirtyGuard';
import type { ReactNode } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { ChevronLeft, Eye, EyeOff, ScanLine, Trash2 } from 'lucide-react';
import { scanCard } from '@/services/cardScan';
import { banks, expiryCheck, networkNames, newId, numberHint, removeWithUndo, saveItem, savedCards } from '../data';
import { confirmSheet } from '@/components/common/Feedback';
import type { SavedCard } from '../data';
import { CardTile, cleanAmount, toAmount } from './MoneyPage';
import { usePersistReady } from '@/services/persist';
import { FieldError, scrollToFirstError } from '@/components/common/FieldError';

export const inputClass =
  'h-12 w-full rounded-md border border-ink/10 bg-white px-4 text-base outline-none transition-colors placeholder:text-ink/60 focus:border-ink/40';

export const withError = (base: string, error?: string) => (error ? `${base} border-danger!` : base);

export function Field({ label, children, hint, error }: { label: string; children: ReactNode; hint?: string; error?: string }) {
  return (
    <label className="flex flex-col gap-2">
      <span className="text-xs font-semibold uppercase tracking-[0.8px] text-ink/70">{label}</span>
      {children}
      {error ? <FieldError message={error} /> : hint && <span className="text-xs text-ink/70">{hint}</span>}
    </label>
  );
}

export function PinField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [show, setShow] = useState(false);
  return (
    <Field label="Card PIN" hint="4 digits, saved with this card">
      <span className="relative flex">
        <input
          value={value}
          onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 4))}
          type={show ? 'text' : 'password'}
          inputMode="numeric"
          enterKeyHint="done"
          autoComplete="off"
          placeholder="••••"
          className={`${inputClass} pr-14 font-display tracking-[4px]`}
        />
        <button
          type="button"
          onClick={() => setShow(!show)}
          aria-label={show ? 'Hide PIN' : 'Show PIN'}
          className="absolute right-0 top-0 flex size-12 items-center justify-center text-ink/70"
        >
          {show ? <EyeOff size={20} strokeWidth={2} /> : <Eye size={20} strokeWidth={2} />}
        </button>
      </span>
    </Field>
  );
}

export function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { id: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="flex h-12 rounded-full border border-ink/10 bg-white p-1">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          onClick={() => onChange(o.id)}
          aria-pressed={value === o.id}
          className={`flex grow items-center justify-center rounded-full text-sm font-semibold transition-colors ${value === o.id ? 'bg-ink text-white' : 'text-ink/70'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function FormShell({
  title,
  subtitle,
  children,
  saveLabel,
  onSave,
  onDelete,
  disabled,
  hint,
  onBack,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  saveLabel: string;
  onSave: () => void;
  onDelete?: () => void;
  disabled?: boolean;
  hint?: string;
  onBack?: () => void;
}) {
  const navigate = useNavigate();
  return (
    <div className="relative mx-auto h-dvh max-w-[430px] overflow-hidden bg-canvas text-ink">
      <div className="pointer-events-none absolute -right-20 -top-28 size-80 rounded-full bg-mod-money/15 opacity-80 blur-3xl" />
      <div className="pointer-events-none absolute -left-28 top-72 size-72 rounded-full bg-accent-soft opacity-70 blur-3xl" />

      <div
        onFocusCapture={(e) => {
          const t = e.target as HTMLElement;
          if (/^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName)) setTimeout(() => t.scrollIntoView({ block: 'center', behavior: 'smooth' }), 300);
        }}
        className="relative h-full overflow-y-auto pb-[calc(128px+env(safe-area-inset-bottom))] [scrollbar-width:none]"
      >
        <header className="grid grid-cols-[44px_1fr_44px] items-center gap-4 px-6 pt-6">
          <button
            onClick={onBack ?? (() => navigate(-1))}
            aria-label="Back"
            className="flex size-11 shrink-0 items-center justify-center rounded-full border border-ink/10 bg-white shadow-sm"
          >
            <ChevronLeft size={22} strokeWidth={2} />
          </button>
          <div className="flex flex-col items-center text-center">
            <h1 className="font-display text-title font-semibold tracking-[-0.8px]">{title}</h1>
            <p className="text-sm text-ink/70">{subtitle}</p>
          </div>
          {onDelete ? (
            <button
              onClick={async () => {
                if (await confirmSheet({ title: 'Delete this item?', message: 'You can undo right after deleting.', confirmLabel: 'Delete', danger: true })) onDelete();
              }}
              aria-label="Delete"
              className="flex size-11 shrink-0 items-center justify-center rounded-full bg-danger/15 text-danger"
            >
              <Trash2 size={20} strokeWidth={2} />
            </button>
          ) : (
            <span aria-hidden="true" />
          )}
        </header>
        {children}
      </div>

      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-canvas via-canvas/90 to-transparent px-6 pb-[calc(32px+env(safe-area-inset-bottom))] pt-8">
        <div className="pointer-events-none absolute inset-0 backdrop-blur-md [mask-image:linear-gradient(to_top,black_55%,transparent)]" />
        {disabled && hint && <p role="status" className="relative mb-2 text-center text-xs text-ink/70">{hint}</p>}
        <button
          onClick={onSave}
          disabled={disabled}
          className="relative flex h-14 w-full items-center justify-center rounded-full bg-ink text-base font-semibold text-white shadow-[0_12px_32px_rgba(17,17,19,0.28)] disabled:opacity-40 disabled:shadow-none"
        >
          {saveLabel}
        </button>
      </div>
    </div>
  );
}

export const detectNetwork = (digits: string) => {
  if (/^3[47]/.test(digits)) return 'Amex';
  if (/^4/.test(digits)) return 'Visa';
  if (/^(5[1-5]|2[2-7])/.test(digits)) return 'Mastercard';
  if (/^(60|65|81|82|508)/.test(digits)) return 'RuPay';
  return undefined;
};

const days = Array.from({ length: 31 }, (_, i) => i + 1);

function AddCardPageForm() {
  const navigate = useNavigate();
  const { id } = useParams();
  const existing = id ? savedCards.find((c) => c.id === id) : undefined;
  const [card, setCard] = useState<SavedCard>(
    existing ?? { id: 'new', bankId: 'hdfc', product: '', type: 'Credit', last4: '', holder: '', network: 'Visa', expiry: '', limit: 0, outstanding: 0, balance: 0, billingDay: 1, dueDay: 15 },
  );
  const [number, setNumber] = useState(existing ? `•••• •••• •••• ${existing.last4}` : '');
  const [raw, setRaw] = useState<{ limit?: string; outstanding?: string }>({});
  const [tried, setTried] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [scanNote, setScanNote] = useState('');
  const guardedBack = useDirtyGuard(useIsDirty({ card, number }), () => navigate(-1));

  if (id && !existing) return <Navigate to="/money" replace />;

  const patch = (p: Partial<SavedCard>) => setCard((c) => ({ ...c, ...p }));

  const onNumber = (v: string) => {
    const digits = v.replace(/\D/g, '').slice(0, 19);
    setNumber(digits.replace(/(\d{4})(?=\d)/g, '$1 '));
    patch({ last4: digits.slice(-4), number: digits.replace(/(\d{4})(?=\d)/g, '$1 '), ...(detectNetwork(digits) ? { network: detectNetwork(digits) } : {}) });
  };

  const onExpiry = (v: string) => {
    const d = v.replace(/\D/g, '').slice(0, 4);
    patch({ expiry: d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d });
  };

  const onScan = async () => {
    setScanning(true);
    try {
      const r = await scanCard();
      if (!r) return;
      if (r.number) onNumber(r.number);
      if (r.expiry) onExpiry(r.expiry);
      if (r.holder) patch({ holder: r.holder });
      setScanNote(r.number || r.expiry || r.holder ? 'Scanned. Check the details below.' : 'Could not read the card. Try better light or enter it manually.');
    } catch (e) {
      setScanNote(`Scan failed: ${(e as Error)?.message ?? String(e)}`);
    } finally {
      setScanning(false);
    }
  };

  const expiry = expiryCheck(card.expiry);
  const expiryError = expiry.invalid;
  const digits = number.startsWith('•') ? '' : number.replace(/\D/g, '');

  const done = () => navigate('/money', { replace: true });
  const all = {
    bankName: card.bankId === 'other' && !card.bankName?.trim() ? 'Bank name is required' : undefined,
    product: card.product.trim() ? undefined : 'Card name is required',
    number: card.last4.length === 4 ? undefined : number.trim() ? 'Enter a valid card number' : 'Card number is required',
    holder: card.holder.trim() ? undefined : 'Name on card is required',
    expiry: card.expiry ? expiryError || undefined : 'Expiry is required',
  };
  const errs = tried ? all : ({} as Partial<typeof all>);
  const save = () => {
    setTried(true);
    if (Object.values(all).some(Boolean)) return scrollToFirstError();
    saveItem(savedCards, { ...card, id: existing ? card.id : newId('c') });
    done();
  };
  const del = () => {
    removeWithUndo(savedCards, card.id, 'Card deleted');
    done();
  };

  return (
    <FormShell
      onBack={guardedBack}
      title={existing ? 'Edit card' : 'Add card'}
      subtitle={existing ? 'Update card details' : 'Save a credit card'}
      saveLabel={existing ? 'Save changes' : 'Save card'}
      onSave={save}
      onDelete={existing ? del : undefined}
    >
      <section className="px-6 pt-6">
        <CardTile card={card} className="w-full" />
        {!existing && (
          <div className="mt-4 flex flex-col items-center gap-2">
            <button
              type="button"
              onClick={onScan}
              disabled={scanning}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-full border border-ink/10 bg-white text-sm font-semibold shadow-sm disabled:opacity-50"
            >
              <ScanLine size={20} strokeWidth={2} />
              {scanning ? 'Scanning…' : 'Scan card'}
            </button>
            <p role="status" className="text-center text-xs text-ink/70">
              {scanNote || 'Reads the card on this device only. The photo is never saved or uploaded.'}
            </p>
          </div>
        )}
      </section>

      <form className="flex flex-col gap-6 px-6 pt-8" onSubmit={(e) => e.preventDefault()}>
        <div className="flex flex-col gap-2">
          <span className="text-xs font-semibold uppercase tracking-[0.8px] text-ink/70">Bank</span>
          <div className="-mx-6 flex gap-2 overflow-x-auto px-6 py-1 [scrollbar-width:none]">
            {banks.map((b) => {
              const on = card.bankId === b.id;
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => patch({ bankId: b.id, bankName: b.id === 'other' ? card.bankName : undefined })}
                  aria-pressed={on}
                  className="flex h-11 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors"
                  style={on ? { background: b.color, color: '#FFFFFF' } : { background: `${b.color}1A`, color: b.color }}
                >
                  {b.name}
                </button>
              );
            })}
          </div>
        </div>

        {card.bankId === 'other' && (
          <Field label="Bank name" hint="Type your bank" error={errs.bankName}>
            <input value={card.bankName ?? ''} onChange={(e) => patch({ bankName: e.target.value })} placeholder="e.g. Federal Bank" className={withError(inputClass, errs.bankName)} />
          </Field>
        )}

        <Field label="Card name" hint="e.g. Regalia, Coral, Millennia" error={errs.product}>
          <input value={card.product} onChange={(e) => patch({ product: e.target.value })} placeholder="Card variant" className={withError(inputClass, errs.product)} />
        </Field>

        <Field label="Card number" hint={numberHint(digits) || `Network detected: ${card.network}`} error={errs.number}>
          <input
            value={number}
            onChange={(e) => onNumber(e.target.value)}
            onFocus={() => existing && number.startsWith('•') && setNumber('')}
            onBlur={() => existing && !number && setNumber(`•••• •••• •••• ${existing.last4}`)}
            inputMode="numeric"
            enterKeyHint="next"
            placeholder="0000 0000 0000 0000"
            className={`${withError(inputClass, errs.number)} font-display tracking-[1px]`}
          />
        </Field>

        <Field label="Name on card" error={errs.holder}>
          <input value={card.holder} onChange={(e) => patch({ holder: e.target.value })} placeholder="Full name" className={withError(inputClass, errs.holder)} />
        </Field>

        <PinField value={card.pin ?? ''} onChange={(pin) => patch({ pin })} />

        <div className="grid grid-cols-2 gap-4">
          <Field label="Expiry" hint={expiryError || expiry.expired || undefined} error={errs.expiry}>
            <input value={card.expiry} onChange={(e) => onExpiry(e.target.value)} inputMode="numeric" enterKeyHint="next" placeholder="MM/YY" className={withError(inputClass, errs.expiry)} />
          </Field>
          <Field label="CVV">
            <input
              value={card.cvv ?? ''}
              onChange={(e) => patch({ cvv: e.target.value.replace(/\D/g, '').slice(0, 4) })}
              inputMode="numeric"
              enterKeyHint="done"
              autoComplete="off"
              placeholder="•••"
              className={`${inputClass} font-display tracking-[2px]`}
            />
          </Field>
        </div>

        <Field label="Network">
          <select value={card.network} onChange={(e) => patch({ network: e.target.value })} className={inputClass}>
            {networkNames.map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </Field>

        <>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Credit limit">
                <input
                  value={raw.limit ?? (card.limit || '')}
                  onChange={(e) => {
                    const s = e.target.value.replace(/\D/g, '');
                    setRaw((r) => ({ ...r, limit: s }));
                    patch({ limit: toAmount(s) });
                  }}
                  inputMode="numeric"
                  enterKeyHint="next"
                  placeholder="₹ 0"
                  className={inputClass}
                />
              </Field>
              <Field label="Outstanding">
                <input
                  value={raw.outstanding ?? (card.outstanding || '')}
                  onChange={(e) => {
                    const s = cleanAmount(e.target.value);
                    setRaw((r) => ({ ...r, outstanding: s }));
                    patch({ outstanding: toAmount(s) });
                  }}
                  inputMode="decimal"
                  enterKeyHint="done"
                  placeholder="₹ 0"
                  className={inputClass}
                />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Billing date">
                <select value={card.billingDay} onChange={(e) => patch({ billingDay: Number(e.target.value) })} className={inputClass}>
                  {days.map((d) => (
                    <option key={d} value={d}>
                      {d} of every month
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Due date">
                <select value={card.dueDay} onChange={(e) => patch({ dueDay: Number(e.target.value) })} className={inputClass}>
                  {days.map((d) => (
                    <option key={d} value={d}>
                      {d} of every month
                    </option>
                  ))}
                </select>
              </Field>
            </div>
        </>
      </form>
    </FormShell>
  );
}

export default function AddCardPage() {
  const ready = usePersistReady();
  const { id } = useParams();
  if (id && !ready) return null;
  return <AddCardPageForm />;
}
