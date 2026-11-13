import { useState } from 'react';
import { useDirtyGuard, useIsDirty } from '@/app/useDirtyGuard';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { CreditCard, Minus, Plus, ScanLine } from 'lucide-react';
import { scanCard } from '@/services/cardScan';
import { bankAccounts, banks, bankById, expiryCheck, inr, networkNames, newId, numberHint, removeWithUndo, saveItem } from '../data';
import type { BankAccount, DebitCard, SavedCard } from '../data';
import { CardTile, cleanAmount, toAmount } from './MoneyPage';
import { Field, FormShell, PinField, detectNetwork, inputClass, withError } from './AddCardPage';
import { usePersistReady } from '@/services/persist';
import { scrollToFirstError } from '@/components/common/FieldError';

const kinds = ['Savings', 'Current', 'Salary'];
const emptyCard: DebitCard = { product: '', last4: '', holder: '', network: 'Visa', expiry: '' };

const GRID_MAX = 10;
const resizeGrid = (g: string[][], rows: number, cols: number) => Array.from({ length: rows }, (_, r) => Array.from({ length: cols }, (_, c) => g[r]?.[c] ?? ''));

function Stepper({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (n: number) => void }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-xs font-semibold text-ink/70">{label}</span>
      <span className="flex items-center gap-2">
        <button type="button" onClick={() => onChange(value - 1)} disabled={value <= min} aria-label={`Fewer ${label.toLowerCase()}`} className="flex size-11 items-center justify-center rounded-full bg-canvas disabled:opacity-40">
          <Minus size={18} strokeWidth={2} />
        </button>
        <span className="w-6 text-center text-sm font-semibold">{value}</span>
        <button type="button" onClick={() => onChange(value + 1)} disabled={value >= max} aria-label={`More ${label.toLowerCase()}`} className="flex size-11 items-center justify-center rounded-full bg-canvas disabled:opacity-40">
          <Plus size={18} strokeWidth={2} />
        </button>
      </span>
    </div>
  );
}

function GridEditor({ grid, onChange }: { grid?: string[][]; onChange: (g?: string[][]) => void }) {
  const on = !!grid;
  const rows = grid?.length ?? 0;
  const cols = grid?.[0]?.length ?? 0;
  const setCell = (r: number, c: number, v: string) => onChange(grid!.map((row, i) => (i === r ? row.map((x, j) => (j === c ? v.replace(/\D/g, '').slice(0, 3) : x)) : row)));
  return (
    <div className="flex flex-col gap-4">
      <button type="button" onClick={() => onChange(on ? undefined : resizeGrid([], 2, 8))} aria-pressed={on} className="flex min-h-12 w-full items-center gap-3 text-left">
        <span className="flex grow flex-col">
          <span className="text-base font-semibold leading-5">Grid card</span>
          <span className="text-sm leading-5 text-ink/70">Number grid on the back of the card</span>
        </span>
        <span className={`flex h-8 w-14 shrink-0 items-center rounded-full p-1 transition-colors ${on ? 'bg-mod-money' : 'bg-ink/15'}`}>
          <span className={`size-6 rounded-full bg-white shadow transition-transform ${on ? 'translate-x-6' : ''}`} />
        </span>
      </button>
      {on && (
        <>
          <Stepper label="Rows" value={rows} min={1} max={GRID_MAX} onChange={(n) => onChange(resizeGrid(grid!, n, cols))} />
          <Stepper label="Columns" value={cols} min={1} max={GRID_MAX} onChange={(n) => onChange(resizeGrid(grid!, rows, n))} />
          <div className="-mx-1 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
            <div className="grid w-max gap-1.5" style={{ gridTemplateColumns: `24px repeat(${cols}, 44px)` }}>
              <span />
              {Array.from({ length: cols }, (_, c) => (
                <span key={c} className="text-center text-xs font-semibold text-ink/70">{String.fromCharCode(65 + c)}</span>
              ))}
              {grid!.map((row, r) => (
                <div key={r} className="contents">
                  <span className="flex items-center text-xs font-semibold text-ink/70">{r + 1}</span>
                  {row.map((v, c) => (
                    <input
                      key={c}
                      value={v}
                      onChange={(e) => setCell(r, c, e.target.value)}
                      inputMode="numeric"
                      autoComplete="off"
                      aria-label={`Row ${r + 1} column ${String.fromCharCode(65 + c)}`}
                      className="h-11 w-11 rounded-lg border border-ink/10 bg-white text-center font-display text-sm font-semibold outline-none focus:ring-2 focus:ring-mod-money/30"
                    />
                  ))}
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function AddBankPageForm() {
  const navigate = useNavigate();
  const { id } = useParams();
  const existing = id ? bankAccounts.find((a) => a.id === id) : undefined;
  const [acc, setAcc] = useState<BankAccount>(existing ?? { id: 'new', bankId: 'hdfc', kind: 'Savings', last4: '', balance: 0 });
  const [hasCard, setHasCard] = useState(!!existing?.debitCard);
  const [card, setCard] = useState<DebitCard>(existing?.debitCard ?? emptyCard);
  const [number, setNumber] = useState(existing?.debitCard ? `•••• •••• •••• ${existing.debitCard.last4}` : '');
  const [scanning, setScanning] = useState(false);
  const [scanNote, setScanNote] = useState('');
  const [rawBalance, setRawBalance] = useState<string | undefined>();
  const [tried, setTried] = useState(false);
  const guardedBack = useDirtyGuard(useIsDirty({ acc, hasCard, card, number }), () => navigate(-1));

  if (id && !existing) return <Navigate to="/money" replace />;

  const bank = bankById(acc.bankId, acc.bankName);
  const setBankName = (name: string) => {
    const preset = banks.find((b) => b.id !== 'other' && b.name.toLowerCase() === name.trim().toLowerCase());
    patch(preset ? { bankId: preset.id, bankName: undefined } : { bankId: 'other', bankName: name });
  };
  const patch = (p: Partial<BankAccount>) => setAcc((a) => ({ ...a, ...p }));
  const patchCard = (p: Partial<DebitCard>) => setCard((c) => ({ ...c, ...p }));

  const onNumber = (v: string) => {
    const digits = v.replace(/\D/g, '').slice(0, 19);
    setNumber(digits.replace(/(\d{4})(?=\d)/g, '$1 '));
    patchCard({ last4: digits.slice(-4), number: digits.replace(/(\d{4})(?=\d)/g, '$1 '), ...(detectNetwork(digits) ? { network: detectNetwork(digits) } : {}) });
  };

  const onExpiry = (v: string) => {
    const d = v.replace(/\D/g, '').slice(0, 4);
    patchCard({ expiry: d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d });
  };

  const onScan = async () => {
    setScanning(true);
    try {
      const r = await scanCard();
      if (!r) return;
      if (r.number) onNumber(r.number);
      if (r.expiry) onExpiry(r.expiry);
      if (r.holder) patchCard({ holder: r.holder });
      setScanNote(r.number || r.expiry || r.holder ? 'Scanned. Check the details below.' : 'Could not read the card. Try better light or enter it manually.');
    } catch (e) {
      setScanNote(`Scan failed: ${(e as Error)?.message ?? String(e)}`);
    } finally {
      setScanning(false);
    }
  };

  const expiry = expiryCheck(card.expiry);
  const digits = number.startsWith('•') ? '' : number.replace(/\D/g, '');
  const preview: SavedCard = { id: 'preview', bankId: acc.bankId, bankName: acc.bankName, type: 'Debit', balance: acc.balance, ...card };
  const done = () => navigate('/money', { replace: true });
  const all = {
    bankName: bank.name.trim() ? undefined : 'Bank name is required',
    last4: acc.accountNumber ? (acc.accountNumber.length >= 9 ? undefined : 'Account number is usually 9 to 18 digits') : acc.last4 ? undefined : 'Account number is required',
    ifsc: !acc.ifsc || /^[A-Z]{4}0[A-Z0-9]{6}$/.test(acc.ifsc) ? undefined : 'IFSC is 11 characters, e.g. HDFC0001234',
    cardNumber: !hasCard || card.last4.length === 4 ? undefined : number.trim() ? 'Enter a valid card number' : 'Card number is required',
    expiry: !hasCard ? undefined : card.expiry ? expiry.invalid || undefined : 'Expiry is required',
  };
  const errs = tried ? all : ({} as Partial<typeof all>);
  const save = () => {
    setTried(true);
    if (Object.values(all).some(Boolean)) return scrollToFirstError();
    saveItem(bankAccounts, { ...acc, id: existing ? acc.id : newId('a'), debitCard: hasCard ? card : undefined });
    done();
  };
  const del = () => {
    removeWithUndo(bankAccounts, acc.id, 'Account deleted');
    done();
  };

  return (
    <FormShell
      onBack={guardedBack}
      title={existing ? 'Edit bank' : 'Add bank'}
      subtitle={existing ? 'Update account details' : 'Add an account and its debit card'}
      saveLabel={existing ? 'Save changes' : 'Save bank account'}
      onSave={save}
      onDelete={existing ? del : undefined}
    >
      <section className="px-6 pt-6">
        {hasCard ? (
          <CardTile card={preview} className="w-full" />
        ) : (
          <div className="flex min-h-[72px] items-center gap-3 rounded-[28px] border border-ink/5 bg-white px-4 py-3 shadow-card">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-md" style={{ background: `${bank.color}1A`, color: bank.color }}>
              <span className="font-display text-lg font-semibold">{bank.name[0]}</span>
            </span>
            <span className="flex min-w-0 grow flex-col gap-0.5">
              <span className="truncate text-base font-semibold leading-5">{bank.name}</span>
              <span className="truncate text-sm leading-5 text-ink/70">
                {acc.kind} •••• {acc.last4 || '0000'}
              </span>
            </span>
            <span className="font-display text-base font-semibold">{inr(acc.balance)}</span>
          </div>
        )}
      </section>

      <form className="flex flex-col gap-6 px-6 pt-8" onSubmit={(e) => e.preventDefault()}>
        <div className="flex flex-col gap-2">
          <span className="text-xs font-semibold uppercase tracking-[0.8px] text-ink/70">Bank</span>
          <div className="-mx-6 flex gap-2 overflow-x-auto px-6 py-1 [scrollbar-width:none]">
            {banks
              .filter((b) => b.id !== 'amex' && b.id !== 'other')
              .map((b) => {
                const on = acc.bankId === b.id;
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => patch({ bankId: b.id, bankName: undefined })}
                    aria-pressed={on}
                    className="flex h-11 shrink-0 items-center rounded-full px-4 text-sm font-semibold transition-colors"
                    style={on ? { background: b.color, color: '#FFFFFF' } : { background: `${b.color}1A`, color: b.color }}
                  >
                    {b.name}
                  </button>
                );
              })}
          </div>
        </div>

        <Field label="Bank name" hint="Pick one above or type your bank" error={errs.bankName}>
          <input value={acc.bankName ?? bank.name} onChange={(e) => setBankName(e.target.value)} placeholder="e.g. Federal Bank" className={withError(inputClass, errs.bankName)} />
        </Field>

        <Field label="Account type">
          <select value={acc.kind} onChange={(e) => patch({ kind: e.target.value })} className={inputClass}>
            {kinds.map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </Field>

        <Field label="Account number" hint={!acc.accountNumber && acc.last4 ? `Saved ending •••• ${acc.last4}. Enter the full number to update.` : undefined} error={errs.last4}>
          <input
            value={acc.accountNumber ?? ''}
            onChange={(e) => {
              const d = e.target.value.replace(/\D/g, '').slice(0, 18);
              patch({ accountNumber: d, last4: d ? d.slice(-4) : acc.last4 });
            }}
            inputMode="numeric"
            enterKeyHint="next"
            autoComplete="off"
            placeholder="Full account number"
            className={withError(inputClass, errs.last4)}
          />
        </Field>

        <div className="grid grid-cols-2 gap-4">
          <Field label="IFSC" error={errs.ifsc}>
            <input
              value={acc.ifsc ?? ''}
              onChange={(e) => patch({ ifsc: e.target.value.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 11) })}
              enterKeyHint="next"
              autoCapitalize="characters"
              autoCorrect="off"
              spellCheck={false}
              placeholder="HDFC0001234"
              className={withError(`${inputClass} font-mono`, errs.ifsc)}
            />
          </Field>
          <Field label="Branch">
            <input value={acc.branch ?? ''} onChange={(e) => patch({ branch: e.target.value })} enterKeyHint="next" autoCapitalize="words" placeholder="e.g. Indiranagar" className={inputClass} />
          </Field>
        </div>

        <Field label="Balance">
          <input
            value={rawBalance ?? (acc.balance || '')}
            onChange={(e) => {
              const s = cleanAmount(e.target.value, true);
              setRawBalance(s);
              patch({ balance: toAmount(s) });
            }}
            inputMode="decimal"
            enterKeyHint="done"
            placeholder="₹ 0"
            className={inputClass}
          />
        </Field>

        <div className="rounded-[28px] border border-ink/5 bg-white p-4 shadow-card">
          <button type="button" onClick={() => setHasCard(!hasCard)} aria-pressed={hasCard} className="flex min-h-12 w-full items-center gap-3 text-left">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-md bg-mod-money/15 text-mod-money">
              <CreditCard size={22} strokeWidth={2} />
            </span>
            <span className="flex grow flex-col">
              <span className="text-base font-semibold leading-5">Debit card</span>
              <span className="text-sm leading-5 text-ink/70">Linked to this account</span>
            </span>
            <span className={`flex h-8 w-14 shrink-0 items-center rounded-full p-1 transition-colors ${hasCard ? 'bg-mod-money' : 'bg-ink/15'}`}>
              <span className={`size-6 rounded-full bg-white shadow transition-transform ${hasCard ? 'translate-x-6' : ''}`} />
            </span>
          </button>

          {hasCard && (
            <div className="mt-4 flex flex-col gap-6 border-t border-ink/10 pt-4">
              {!existing?.debitCard && (
                <div className="flex flex-col items-center gap-2">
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
              <Field label="Card name" hint="e.g. Classic, Platinum, SimplySAVE">
                <input value={card.product} onChange={(e) => patchCard({ product: e.target.value })} placeholder="Card variant" className={inputClass} />
              </Field>
              <Field label="Card number" hint={numberHint(digits) || `Network detected: ${card.network}`} error={errs.cardNumber}>
                <input
                  value={number}
                  onChange={(e) => onNumber(e.target.value)}
                  onFocus={() => existing && number.startsWith('•') && setNumber('')}
                  inputMode="numeric"
                  enterKeyHint="next"
                  placeholder="0000 0000 0000 0000"
                  className={`${withError(inputClass, errs.cardNumber)} font-display tracking-[1px]`}
                />
              </Field>
              <Field label="Name on card">
                <input value={card.holder} onChange={(e) => patchCard({ holder: e.target.value })} placeholder="Full name" className={inputClass} />
              </Field>
              <PinField value={card.pin ?? ''} onChange={(pin) => patchCard({ pin })} />
              <div className="grid grid-cols-2 gap-4">
                <Field label="Expiry" hint={expiry.invalid || expiry.expired || undefined} error={errs.expiry}>
                  <input value={card.expiry} onChange={(e) => onExpiry(e.target.value)} inputMode="numeric" enterKeyHint="next" placeholder="MM/YY" className={withError(inputClass, errs.expiry)} />
                </Field>
                <Field label="CVV">
                  <input
                    value={card.cvv ?? ''}
                    onChange={(e) => patchCard({ cvv: e.target.value.replace(/\D/g, '').slice(0, 4) })}
                    inputMode="numeric"
                    enterKeyHint="done"
                    autoComplete="off"
                    placeholder="•••"
                    className={`${inputClass} font-display tracking-[2px]`}
                  />
                </Field>
              </div>
              <Field label="Network">
                <select value={card.network} onChange={(e) => patchCard({ network: e.target.value })} className={inputClass}>
                  {networkNames.map((n) => (
                    <option key={n}>{n}</option>
                  ))}
                </select>
              </Field>
              <div className="border-t border-ink/10 pt-4">
                <GridEditor grid={card.grid} onChange={(grid) => patchCard({ grid })} />
              </div>
            </div>
          )}
        </div>
      </form>
    </FormShell>
  );
}

export default function AddBankPage() {
  const ready = usePersistReady();
  const { id } = useParams();
  if (id && !ready) return null;
  return <AddBankPageForm />;
}
