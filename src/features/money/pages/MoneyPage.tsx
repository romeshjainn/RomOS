import { useEffect, useReducer, useState } from 'react';
import { copySensitive } from '@/services/clipboard';
import { confirmSheet, toast, toastUndo } from '@/components/common/Feedback';
import { useNavigate } from 'react-router-dom';
import { useBackHandler } from '@/app/backStack';
import { ArrowDownRight, ArrowUpRight, ChartCandlestick, ChartPie, ChevronLeft, CreditCard, Check, Copy, Eye, EyeOff, Landmark, Pencil, Plus, Repeat, TrendingUp, Wallet, X } from 'lucide-react';
import { subscribeMoney, syncList, bankAccounts, bankById, cardAmount, debitCardOf, currentValue, dueStatus, inr, investments, invested, networks, newId, readSetting, removeWithUndo, savedCards, wallets } from '../data';
import type { InvestmentKind, SavedCard } from '../data';

const ordinal = (n: number) => {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
};

const MASK = '••••';

export function CardTile({ card, onClick, flippable, className = 'w-[300px] shrink-0 snap-start', mask }: { card: SavedCard; onClick?: () => void; flippable?: boolean; className?: string; mask?: boolean }) {
  const bank = bankById(card.bankId, card.bankName);
  const net = networks[card.network];
  const { label, amount } = cardAmount(card);
  const [flipped, setFlipped] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showPin, setShowPin] = useState(false);
  const face = '[backface-visibility:hidden]';

  useEffect(() => {
    if (!flipped) return;
    const hide = () => {
      setFlipped(false);
      setShowPin(false);
    };
    const t = setTimeout(hide, 15000);
    const onVis = () => document.hidden && hide();
    document.addEventListener('visibilitychange', onVis);
    return () => {
      clearTimeout(t);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [flipped]);
  const surface = { background: `linear-gradient(135deg, #FFFFFF 40%, ${bank.color}1F)` };

  const copyDetails = () => {
    const text = [
      `${bank.name} ${card.product} (${card.type})`,
      `Card number: ${card.number ?? `•••• •••• •••• ${card.last4}`}`,
      `Cardholder: ${card.holder}`,
      `Expiry: ${card.expiry}`,
      `CVV: ${card.cvv ?? '—'}`,
    ].join('\n');
    void copySensitive(text).catch(() => undefined);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
    const clear: string = readSetting('clipboardClear', '30 sec');
    toast(clear === 'Off' ? 'Copied' : `Copied · clipboard clears in ${clear}`);
  };

  return (
    <div className={`relative flex [perspective:1200px] ${className}`}>
      <div
        className={`relative flex w-full transition-transform duration-500 [transform-style:preserve-3d] ${flippable ? 'min-h-[256px]' : ''}`}
        style={{ transform: flipped ? 'rotateY(180deg)' : undefined }}
      >
        <div inert={flipped} className={`relative flex w-full ${face} ${flipped ? 'pointer-events-none' : ''}`}>
          {flippable && (
            <button
              onClick={() => setFlipped(true)}
              aria-label={`View ${bank.name} ${card.product} card details`}
              className="absolute right-3 top-3 z-10 flex size-11 items-center justify-center rounded-full"
              style={{ background: `${bank.color}1A`, color: bank.color }}
            >
              <Eye size={20} strokeWidth={2} />
            </button>
          )}
          <button
            onClick={onClick}
            disabled={!onClick}
            aria-label={`${bank.name} ${card.product} card`}
            className="flex w-full flex-col justify-between rounded-[28px] border border-ink/5 p-5 text-left shadow-card"
            style={surface}
          >
            <span className={`flex w-full items-center gap-3 ${flippable ? 'pr-12' : ''}`}>
              <span className="flex size-10 shrink-0 items-center justify-center rounded-md" style={{ background: `${bank.color}1A`, color: bank.color }}>
                {bank.icon ? (
                  <svg viewBox="0 0 24 24" width={20} height={20} role="img" aria-label={bank.icon.title}>
                    <path d={bank.icon.path} fill={bank.color} />
                  </svg>
                ) : (
                  <span className="font-display text-base font-semibold">{bank.name[0]}</span>
                )}
              </span>
              <span className="flex min-w-0 grow flex-col">
                <span className="truncate text-sm font-semibold leading-5">{bank.name}</span>
                <span className="truncate text-xs leading-4 text-ink/70">{card.product || 'Card name'}</span>
              </span>
              {!flippable && (
                <span className="rounded-full px-3 py-1 text-xs font-semibold" style={{ background: `${bank.color}1A`, color: bank.color }}>
                  {card.type}
                </span>
              )}
            </span>
            <span className="mt-6 font-display text-lg font-semibold tracking-[2px] text-ink">•••• •••• •••• {card.last4 || '0000'}</span>
            <span className="mt-6 flex w-full items-end justify-between">
              <span className="flex flex-col">
                <span className="text-xs text-ink/70">{flippable ? `${card.type} · ${label}` : label}</span>
                <span className="font-display text-base font-semibold">{mask ? MASK : inr(amount)}</span>
              </span>
              <span className="flex flex-col items-end gap-1">
                <span className="text-xs text-ink/70">{card.expiry || 'MM/YY'}</span>
                {net ? (
                  <svg viewBox="0 0 24 24" width={28} height={28} role="img" aria-label={net.title}>
                    <path d={net.path} fill={`#${net.hex}`} />
                  </svg>
                ) : (
                  <span className="text-sm font-bold italic text-[#1D5FA8]">{card.network}</span>
                )}
              </span>
            </span>
          </button>
        </div>

        {flippable && (
          <div
            inert={!flipped}
            className={`absolute inset-0 flex flex-col justify-between rounded-[28px] border border-ink/5 p-5 shadow-card ${face} ${flipped ? '' : 'pointer-events-none'}`}
            style={{ ...surface, transform: 'rotateY(180deg)' }}
          >
            <div className="flex items-center justify-between">
              <span className="font-display text-base font-semibold">Card details</span>
              <button
                onClick={() => {
                  setFlipped(false);
                  setShowPin(false);
                }}
                aria-label="Hide card details"
                className="flex size-11 items-center justify-center rounded-full"
                style={{ background: `${bank.color}1A`, color: bank.color }}
              >
                <EyeOff size={20} strokeWidth={2} />
              </button>
            </div>
            <div>
              <span className="text-xs text-ink/70">Card number</span>
              <p className="font-display text-lg font-semibold tracking-[1px]">{card.number ?? `•••• •••• •••• ${card.last4}`}</p>
            </div>
            <div className="grid grid-cols-3 gap-3">
              {[
                ['Expiry', card.expiry],
                ['CVV', card.cvv ?? '—'],
              ].map(([k, v]) => (
                <div key={k}>
                  <span className="text-xs text-ink/70">{k}</span>
                  <p className="font-display text-base font-semibold">{v}</p>
                </div>
              ))}
              <button onClick={() => setShowPin(!showPin)} aria-label={showPin ? 'Hide PIN' : 'Show PIN'} className="flex min-h-11 flex-col items-start justify-center text-left">
                <span className="text-xs text-ink/70">PIN</span>
                <span className="font-display text-base font-semibold">{card.pin ? (showPin ? card.pin : '••••') : '—'}</span>
              </button>
            </div>
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <span className="text-xs text-ink/70">Cardholder</span>
                <p className="truncate text-sm font-semibold">{card.holder}</p>
              </div>
              <button
                onClick={copyDetails}
                className="flex h-11 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-semibold text-white"
                style={{ background: bank.color }}
              >
                {copied ? <Check size={16} strokeWidth={2} /> : <Copy size={16} strokeWidth={2} />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export const cleanAmount = (v: string, neg = false) => {
  let s = v.replace(neg ? /[^\d.-]/g : /[^\d.]/g, '');
  const minus = neg && s.startsWith('-') ? '-' : '';
  s = s.replace(/-/g, '');
  const i = s.indexOf('.');
  if (i >= 0) s = s.slice(0, i + 1) + s.slice(i + 1).replace(/\./g, '');
  return minus + s;
};
export const toAmount = (s: string) => {
  const n = Number(s);
  return Number.isFinite(n) ? n : 0;
};

function EditSheet({ title, label, value, onSave, onDelete, onClose }: { title: string; label: string; value: number; onSave: (v: number) => void; onDelete?: () => void; onClose: () => void }) {
  const [text, setText] = useState(String(Math.round(value * 100) / 100));
  useBackHandler(true, onClose);
  const valid = text.trim() !== '' && Number.isFinite(Number(text));
  const amount = Math.round(toAmount(text) * 100) / 100;
  return (
    <div className="absolute inset-0 z-30 flex items-end bg-ink/30" onClick={onClose}>
      <div role="dialog" aria-label={title} onClick={(e) => e.stopPropagation()} className="w-full rounded-t-[32px] bg-white p-6 pb-[calc(32px+env(safe-area-inset-bottom))] shadow-card">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-xl font-semibold leading-7">{title}</h2>
            <p className="text-sm text-ink/70">{label}</p>
          </div>
          <button onClick={onClose} aria-label="Close" className="flex size-11 items-center justify-center rounded-full border border-ink/10">
            <X size={20} strokeWidth={2} />
          </button>
        </div>
        <label className="mt-6 flex h-14 items-center gap-2 rounded-md border border-ink/10 bg-canvas px-4 focus-within:border-ink/40">
          <span className="font-display text-xl text-ink/40">₹</span>
          <input
            autoFocus
            value={text}
            onChange={(e) => setText(cleanAmount(e.target.value, true))}
            inputMode="decimal"
            enterKeyHint="done"
            aria-label={label}
            className="min-w-0 grow bg-transparent font-display text-2xl font-semibold outline-none"
          />
        </label>
        <button
          disabled={!valid}
          onClick={() => {
            onSave(amount);
            onClose();
          }}
          className="mt-6 flex h-14 w-full items-center justify-center rounded-full bg-ink text-base font-semibold text-white shadow-[0_12px_32px_rgba(17,17,19,0.28)] disabled:opacity-40"
        >
          Save
        </button>
        {onDelete && (
          <button
            onClick={async () => {
              if (await confirmSheet({ title: `Delete ${title}?`, message: 'You can undo right after deleting.', confirmLabel: 'Delete', danger: true })) {
                onDelete();
                onClose();
              }
            }}
            className="mt-3 flex h-12 w-full items-center justify-center rounded-full bg-danger/15 text-sm font-semibold text-danger"
          >
            Delete
          </button>
        )}
      </div>
    </div>
  );
}

function AddWalletSheet({ onAdd, onClose }: { onAdd: (name: string, balance: number) => void; onClose: () => void }) {
  const [name, setName] = useState('');
  const [text, setText] = useState('');
  useBackHandler(true, onClose);
  const amount = Math.round(toAmount(text) * 100) / 100;
  return (
    <div className="absolute inset-0 z-30 flex items-end bg-ink/30" onClick={onClose}>
      <div role="dialog" aria-label="Add wallet" onClick={(e) => e.stopPropagation()} className="w-full rounded-t-[32px] bg-white p-6 pb-[calc(32px+env(safe-area-inset-bottom))] shadow-card">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-xl font-semibold leading-7">Add wallet</h2>
            <p className="text-sm text-ink/70">UPI, app wallet or cash</p>
          </div>
          <button onClick={onClose} aria-label="Close" className="flex size-11 items-center justify-center rounded-full border border-ink/10">
            <X size={20} strokeWidth={2} />
          </button>
        </div>
        <div className="mt-6 flex flex-col gap-3">
          <input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Wallet name (e.g. Amazon Pay)"
            aria-label="Wallet name"
            className="h-14 w-full rounded-md border border-ink/10 bg-canvas px-4 text-base outline-none focus:border-ink/40"
          />
          <label className="flex h-14 items-center gap-2 rounded-md border border-ink/10 bg-canvas px-4 focus-within:border-ink/40">
            <span className="font-display text-xl text-ink/40">₹</span>
            <input
              value={text}
              onChange={(e) => setText(cleanAmount(e.target.value))}
              inputMode="decimal"
              enterKeyHint="done"
              placeholder="Balance"
              aria-label="Balance"
              className="min-w-0 grow bg-transparent font-display text-xl font-semibold outline-none"
            />
          </label>
        </div>
        <button
          onClick={() => {
            if (name.trim()) {
              onAdd(name.trim(), amount);
              onClose();
            }
          }}
          className="mt-6 flex h-14 w-full items-center justify-center rounded-full bg-ink text-base font-semibold text-white shadow-[0_12px_32px_rgba(17,17,19,0.28)]"
        >
          Add wallet
        </button>
      </div>
    </div>
  );
}

export default function MoneyPage() {
  const navigate = useNavigate();
  const [, bump] = useReducer((n: number) => n + 1, 0);
  useEffect(() => subscribeMoney(bump), []);
  const accounts = bankAccounts;
  const walletList = wallets;
  const cards = savedCards;
  const setAccounts = (f: (l: typeof bankAccounts) => typeof bankAccounts) => syncList(bankAccounts, f(bankAccounts));
  const setWalletList = (f: (l: typeof wallets) => typeof wallets) => syncList(wallets, f(wallets));
  const setCards = (f: (l: typeof savedCards) => typeof savedCards) => syncList(savedCards, f(savedCards));
  const [editing, setEditing] = useState<{ title: string; label: string; value: number; onSave: (v: number) => void; onDelete?: () => void } | null>(null);
  const [adding, setAdding] = useState(false);
  const [addingWallet, setAddingWallet] = useState(false);
  useBackHandler(adding, () => setAdding(false));
  const [kind, setKind] = useState<'all' | InvestmentKind>('all');
  const kinds: { id: 'all' | InvestmentKind; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'mf', label: 'Mutual Funds' },
    { id: 'stock', label: 'Stocks' },
  ];
  const visibleInvestments = investments.filter((i) => kind === 'all' || i.kind === kind);
  const totalInvested = visibleInvestments.reduce((s, i) => s + invested(i), 0);
  const totalCurrent = visibleInvestments.reduce((s, i) => s + currentValue(i), 0);
  const totalPnl = totalCurrent - totalInvested;
  const banksTotal = accounts.reduce((s, a) => s + a.balance, 0);
  const walletsTotal = walletList.reduce((s, w) => s + w.balance, 0);
  const creditCards = cards.filter((c) => c.type === 'Credit');
  const creditOutstanding = creditCards.reduce((s, c) => s + (c.outstanding ?? 0), 0);
  const [includeInvestments, setIncludeInvestments] = useState(true);
  const [hidden, setHidden] = useState(() => readSetting('hideBalances', false));
  const m = (v: string) => (hidden ? MASK : v);
  const assets = banksTotal + walletsTotal + (includeInvestments ? investments.reduce((s, i) => s + currentValue(i), 0) : 0);
  const liabilities = creditOutstanding;
  const netWorth = assets - liabilities;
  const nwText = m(inr(netWorth));
  const nwPrefix = nwText.startsWith('−') ? '−₹' : '₹';
  const kindLabel = kinds.find((k) => k.id === kind)?.label ?? 'All';

  return (
    <div className="relative mx-auto h-dvh max-w-[430px] overflow-hidden bg-canvas text-ink">
      <div className="pointer-events-none absolute -right-20 -top-28 size-80 rounded-full bg-mod-money/15 opacity-80 blur-3xl" />
      <div className="pointer-events-none absolute -left-28 top-72 size-72 rounded-full bg-accent-soft opacity-70 blur-3xl" />

      <div className="relative h-full overflow-y-auto pb-[calc(112px+env(safe-area-inset-bottom))] [scrollbar-width:none]">
        <header className="grid grid-cols-[44px_1fr_44px] items-center gap-4 px-6 pt-6">
          <button
            onClick={() => navigate('/')}
            aria-label="Back to Home"
            className="flex size-11 shrink-0 items-center justify-center rounded-full border border-ink/10 bg-white shadow-sm"
          >
            <ChevronLeft size={22} strokeWidth={2} />
          </button>
          <div className="flex flex-col items-center text-center">
            <h1 className="font-display text-title font-semibold tracking-[-0.8px]">Money</h1>
            <p className="text-sm text-ink/70">Your complete picture</p>
          </div>
          <button
            onClick={() => setHidden((h) => !h)}
            aria-label={hidden ? 'Show balances' : 'Hide balances'}
            aria-pressed={hidden}
            className="flex size-11 shrink-0 items-center justify-center rounded-full border border-ink/10 bg-white shadow-sm"
          >
            {hidden ? <EyeOff size={20} strokeWidth={2} /> : <Eye size={20} strokeWidth={2} />}
          </button>
        </header>

        <section className="pt-6">
          <div className="flex snap-x snap-mandatory scroll-px-6 gap-3 overflow-x-auto px-6 py-2 [scrollbar-width:none]">
            <div className="relative w-[300px] shrink-0 snap-start overflow-hidden rounded-[28px] border border-ink/5 bg-white p-6 shadow-card">
              <div className="pointer-events-none absolute -right-16 -top-20 size-56 rounded-full bg-mod-money/15 opacity-80 blur-3xl" />
              <div className="relative">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium text-ink/70">Net worth</p>
                  {!includeInvestments && <span className="rounded-full bg-ink/5 px-3 py-1 text-xs font-semibold text-ink/70">Excl. investments</span>}
                </div>
                <p className="mt-3 font-display text-[44px] font-semibold leading-[52px] tracking-[-1.2px]">
                  {hidden ? (
                    MASK
                  ) : (
                    <>
                      <span className="mr-1 text-[28px] text-ink/40">{nwPrefix}</span>
                      {nwText.slice(nwPrefix.length)}
                    </>
                  )}
                </p>

                {assets > 0 && (
                  <div className="mt-6 flex h-2 overflow-hidden rounded-full bg-ink/5">
                    <span className="bg-mod-money" style={{ width: `${(assets / (assets + liabilities)) * 100}%` }} />
                    <span className="grow bg-danger" />
                  </div>
                )}
                <div className="mt-4 grid grid-cols-2 gap-4">
                  <div>
                    <span className="flex items-center gap-2 text-xs font-medium text-ink/70">
                      <span className="size-2 rounded-full bg-mod-money" /> Assets
                    </span>
                    <p className="mt-1 font-display text-lg font-semibold leading-6">{m(inr(assets))}</p>
                  </div>
                  <div>
                    <span className="flex items-center gap-2 text-xs font-medium text-ink/70">
                      <span className="size-2 rounded-full bg-danger" /> Liabilities
                    </span>
                    <p className="mt-1 font-display text-lg font-semibold leading-6">{m(inr(liabilities))}</p>
                  </div>
                </div>
              </div>
            </div>
            {[...cards, ...accounts.map(debitCardOf).filter((c): c is SavedCard => !!c)].map((c) => (
              <CardTile key={c.id} card={c} onClick={() => navigate(c.type === 'Debit' ? `/money/banks/${c.id.slice(2)}/edit` : `/money/cards/${c.id}/edit`)} flippable mask={hidden} />
            ))}
            <button
              onClick={() => navigate('/money/cards/new')}
              aria-label="Add card"
              className="flex w-[160px] shrink-0 snap-start flex-col items-center justify-center gap-2 rounded-[28px] border border-dashed border-ink/20 bg-white/60 text-sm font-semibold text-ink/70"
            >
              <span className="flex size-12 items-center justify-center rounded-full bg-white shadow-sm">
                <Plus size={22} strokeWidth={2} />
              </span>
              Add card
            </button>
          </div>
        </section>

        <section className="px-6 pt-8">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.8px] text-ok-text">
              <Landmark size={14} strokeWidth={2} /> Bank accounts
            </span>
            <span className="font-display text-sm font-semibold">{m(inr(banksTotal))}</span>
          </div>
          <div className="mt-2 rounded-[28px] border border-ink/5 bg-white px-4 shadow-card">
            {accounts.length === 0 && <p className="py-8 text-center text-sm text-ink/70">No bank accounts yet</p>}
            {accounts.map((a, idx) => {
              const bank = bankById(a.bankId, a.bankName);
              return (
                <div key={a.id} className={`flex min-h-[72px] items-center gap-2 py-3 ${idx > 0 ? 'border-t border-ink/10' : ''}`}>
                  <button onClick={() => navigate(`/money/banks/${a.id}/edit`)} className="flex min-w-0 grow items-center gap-3 text-left">
                  <span className="flex size-12 shrink-0 items-center justify-center rounded-md" style={{ background: `${bank.color}1A`, color: bank.color }}>
                    {bank.icon ? (
                      <svg viewBox="0 0 24 24" width={22} height={22} role="img" aria-label={bank.icon.title}>
                        <path d={bank.icon.path} fill={bank.color} />
                      </svg>
                    ) : (
                      <span className="font-display text-lg font-semibold">{bank.name[0]}</span>
                    )}
                  </span>
                  <span className="flex min-w-0 grow flex-col gap-0.5">
                    <span className="truncate text-base font-semibold leading-5">{bank.name}</span>
                    <span className="truncate text-sm leading-5 text-ink/70">
                      {a.kind} •••• {a.last4}{a.debitCard ? ` · Debit •••• ${a.debitCard.last4}` : ''}
                    </span>
                  </span>
                  </button>
                  <span className="font-display text-base font-semibold">{m(inr(a.balance))}</span>
                  <button
                    onClick={() => setEditing({ title: `${bank.name} ${a.kind}`, label: 'Current balance', value: a.balance, onSave: (v) => setAccounts((l) => { const n = l.map((x) => (x.id === a.id ? { ...x, balance: v } : x)); syncList(bankAccounts, n); return n; }) })}
                    aria-label="Edit"
                    className="flex size-11 shrink-0 items-center justify-center rounded-full bg-canvas text-ink"
                  >
                    <Pencil size={16} strokeWidth={2} />
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        <section className="px-6 pt-8">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.8px] text-warn-text">
              <Wallet size={14} strokeWidth={2} /> Wallets
            </span>
            <span className="font-display text-sm font-semibold">{m(inr(walletsTotal))}</span>
          </div>
          <div className="mt-2 rounded-[28px] border border-ink/5 bg-white px-4 shadow-card">
            {walletList.length === 0 && <p className="py-8 text-center text-sm text-ink/70">No wallets yet</p>}
            {walletList.map((w, idx) => (
              <div key={w.id} className={`flex min-h-[72px] items-center gap-3 py-3 ${idx > 0 ? 'border-t border-ink/10' : ''}`}>
                <span className="flex size-12 shrink-0 items-center justify-center rounded-md" style={{ background: w.bg, color: w.fg }}>
                  <Wallet size={22} strokeWidth={2} />
                </span>
                <span className="flex min-w-0 grow flex-col gap-0.5">
                  <span className="truncate text-base font-semibold leading-5">{w.name}</span>
                  <span className="truncate text-sm leading-5 text-ink/70">{w.sub}</span>
                </span>
                <span className="font-display text-base font-semibold">{m(inr(w.balance))}</span>
                <button
                    onClick={() => setEditing({ title: w.name, label: 'Current balance', value: w.balance, onDelete: () => removeWithUndo(wallets, w.id, 'Wallet deleted'), onSave: (v) => setWalletList((l) => { const n = l.map((x) => (x.id === w.id ? { ...x, balance: v } : x)); syncList(wallets, n); return n; }) })}
                    aria-label="Edit"
                    className="flex size-11 shrink-0 items-center justify-center rounded-full bg-canvas text-ink"
                  >
                    <Pencil size={16} strokeWidth={2} />
                  </button>
              </div>
            ))}
          </div>
        </section>

        <section className="px-6 pt-8">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.8px] text-mod-notes">
              <CreditCard size={14} strokeWidth={2} /> Credit cards
            </span>
            <span className="font-display text-sm font-semibold text-mod-notes">{m(creditOutstanding > 0 ? `−${inr(creditOutstanding)}` : inr(0))}</span>
          </div>
          <div className="mt-2 rounded-[28px] border border-ink/5 bg-white px-4 shadow-card">
            {creditCards.length === 0 && <p className="py-8 text-center text-sm text-ink/70">No credit cards yet</p>}
            {creditCards.map((c, idx) => {
              const bank = bankById(c.bankId, c.bankName);
              const used = c.limit ? ((c.outstanding ?? 0) / c.limit) * 100 : 0;
              const barColor = used > 70 ? 'var(--color-danger)' : used > 30 ? 'var(--color-warn)' : bank.color;
              const due = dueStatus(c);
              const owed = c.outstanding ?? 0;
              return (
                <div key={c.id} className={`flex flex-col py-3 ${idx > 0 ? 'border-t border-ink/10' : ''}`}>
                  <div className="flex min-h-[72px] items-center gap-2">
                    <button onClick={() => navigate(`/money/cards/${c.id}/edit`)} className="flex min-w-0 grow items-center gap-3 text-left">
                      <span className="flex size-12 shrink-0 items-center justify-center rounded-md" style={{ background: `${bank.color}1A`, color: bank.color }}>
                        {bank.icon ? (
                          <svg viewBox="0 0 24 24" width={22} height={22} role="img" aria-label={bank.icon.title}>
                            <path d={bank.icon.path} fill={bank.color} />
                          </svg>
                        ) : (
                          <span className="font-display text-lg font-semibold">{bank.name[0]}</span>
                        )}
                      </span>
                      <span className="flex min-w-0 grow flex-col gap-1">
                        <span className="truncate text-base font-semibold leading-5">
                          {bank.name} {c.product}
                        </span>
                        <span className="h-1.5 w-full overflow-hidden rounded-full bg-ink/5">
                          <span className="block h-full rounded-full" style={{ width: `${Math.min(used, 100)}%`, background: barColor }} />
                        </span>
                        <span className="truncate text-xs leading-4 text-ink/70">
                          •••• {c.last4} · {used.toFixed(0)}% of {m(inr(c.limit ?? 0))} used
                          {c.billingDay ? ` · bills ${ordinal(c.billingDay)}` : ''}
                          {c.dueDay ? ` · due ${ordinal(c.dueDay)}` : ''}
                        </span>
                      </span>
                    </button>
                    <span className="shrink-0 font-display text-base font-semibold text-mod-notes">{m(owed > 0 ? `−${inr(owed)}` : inr(0))}</span>
                    <button
                      onClick={() => setEditing({ title: `${bank.name} ${c.product}`, label: 'Amount you owe', value: owed, onSave: (v) => setCards((l) => { const n = l.map((x) => (x.id === c.id ? { ...x, outstanding: v } : x)); syncList(savedCards, n); return n; }) })}
                      aria-label="Edit"
                      className="flex size-11 shrink-0 items-center justify-center rounded-full bg-canvas text-ink"
                    >
                      <Pencil size={16} strokeWidth={2} />
                    </button>
                  </div>
                  {owed > 0 && (
                    <div className="flex items-center justify-between gap-2 pl-14">
                      {due ? (
                        <span
                          className="rounded-full px-3 py-1 text-xs font-semibold"
                          style={{
                            background: `color-mix(in srgb, ${due.tone === 'bad' ? 'var(--color-danger)' : due.tone === 'warn' ? 'var(--color-warn)' : 'var(--color-mod-money)'} 15%, transparent)`,
                            color: due.tone === 'bad' ? 'var(--color-danger)' : due.tone === 'warn' ? 'var(--color-warn-text)' : 'var(--color-mod-money)',
                          }}
                        >
                          {due.text}
                        </span>
                      ) : (
                        <span />
                      )}
                      <button
                        onClick={() => {
                          const prev = owed;
                          setCards((l) => { const n = l.map((x) => (x.id === c.id ? { ...x, outstanding: 0 } : x)); syncList(savedCards, n); return n; });
                          toastUndo('Marked as paid', () => setCards((l) => { const n = l.map((x) => (x.id === c.id ? { ...x, outstanding: prev } : x)); syncList(savedCards, n); return n; }));
                        }}
                        className="flex h-11 items-center gap-1.5 rounded-full bg-ink/5 px-4 text-sm font-semibold"
                      >
                        <Check size={16} strokeWidth={2} /> Mark paid
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        <section className="px-6 pt-8">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.8px] text-accent-strong">
              <TrendingUp size={14} strokeWidth={2} /> Investments
            </span>
            <span className="font-display text-sm font-semibold">
              <span className="mr-1.5 text-xs font-medium text-ink/70">{kindLabel}</span>
              {m(inr(totalCurrent))}
            </span>
          </div>

          <div className="mt-2 grid grid-cols-3 gap-2">
            {[
              { label: 'Invested', value: m(inr(totalInvested)), tone: undefined as string | undefined },
              { label: 'Current', value: m(inr(totalCurrent)), tone: undefined as string | undefined },
              { label: 'Returns', value: m(`${totalPnl >= 0 ? '+' : '−'}${inr(Math.abs(totalPnl))}`), tone: totalPnl >= 0 ? 'var(--color-mod-money)' : 'var(--color-danger)' },
            ].map((s) => (
              <div key={s.label} className="rounded-md border border-ink/5 bg-white p-3 shadow-sm">
                <span className="text-xs text-ink/70">{s.label}</span>
                <p className="mt-1 truncate font-display text-sm font-semibold" style={s.tone ? { color: s.tone } : undefined}>
                  {s.value}
                </p>
              </div>
            ))}
          </div>

          <div className="mt-3 flex min-h-[56px] items-center justify-between rounded-md border border-ink/5 bg-white px-4 shadow-sm">
            <span className="flex flex-col">
              <span className="text-sm font-semibold">Include in net worth</span>
              <span className="text-xs text-ink/70">{includeInvestments ? 'All holdings counted in assets' : 'Excluded from assets'}</span>
            </span>
            <button
              role="switch"
              aria-checked={includeInvestments}
              aria-label="Include investments in net worth"
              onClick={() => setIncludeInvestments((v) => !v)}
              className="flex h-11 w-14 items-center justify-center"
            >
              <span className={`flex h-8 w-14 items-center rounded-full p-1 transition-colors ${includeInvestments ? 'bg-mod-money' : 'bg-ink/15'}`}>
                <span className={`size-6 rounded-full bg-white shadow transition-transform ${includeInvestments ? 'translate-x-6' : ''}`} />
              </span>
            </button>
          </div>

          <div className="flex gap-2 pt-4">
            {kinds.map((k) => (
              <button
                key={k.id}
                onClick={() => setKind(k.id)}
                aria-pressed={kind === k.id}
                className={`flex h-11 items-center rounded-full px-4 text-sm font-semibold transition-colors ${
                  kind === k.id ? 'bg-ink text-white' : 'border border-ink/10 bg-white text-ink'
                }`}
              >
                {k.label}
              </button>
            ))}
          </div>

          <div className="mt-3 rounded-[28px] border border-ink/5 bg-white px-4 shadow-card">
            {visibleInvestments.length === 0 && <p className="py-8 text-center text-sm text-ink/70">No investments yet</p>}
            {visibleInvestments.map((i, idx) => {
              const pnl = currentValue(i) - invested(i);
              const pct = invested(i) ? (pnl / invested(i)) * 100 : 0;
              const up = pnl >= 0;
              return (
                <button
                  key={i.id}
                  onClick={() => navigate(`/money/investments/${i.id}/edit`)}
                  className={`flex min-h-[72px] w-full items-center gap-3 py-3 text-left ${idx > 0 ? 'border-t border-ink/10' : ''}`}
                >
                  <span
                    className="flex size-12 shrink-0 items-center justify-center rounded-md"
                    style={i.kind === 'mf' ? { background: 'var(--color-accent-soft)', color: 'var(--color-accent-strong)' } : { background: 'color-mix(in srgb, var(--color-mod-money) 15%, transparent)', color: 'var(--color-mod-money)' }}
                  >
                    {i.kind === 'mf' ? <ChartPie size={22} strokeWidth={2} /> : <ChartCandlestick size={22} strokeWidth={2} />}
                  </span>
                  <span className="flex min-w-0 grow flex-col gap-0.5">
                    <span className="truncate text-base font-semibold leading-5">{i.name}</span>
                    <span className="flex items-center gap-1 truncate text-sm leading-5 text-ink/70">
                      {i.sip && <Repeat size={12} strokeWidth={2} className="shrink-0" />}
                      {i.kind === 'mf' ? `${i.qty.toLocaleString('en-IN')} units` : `${i.qty} shares`} {i.code.trim() ? ` · ${i.code.split(' · ')[0]}` : ''}
                      {i.sip ? ` · SIP ${m(inr(i.sip.amount))}/mo` : ''}
                    </span>
                  </span>
                  <span className="flex shrink-0 flex-col items-end gap-0.5">
                    <span className="font-display text-base font-semibold">{m(inr(currentValue(i)))}</span>
                    <span className="flex items-center text-xs font-semibold" style={{ color: up ? 'var(--color-mod-money)' : 'var(--color-danger)' }}>
                      {up ? <ArrowUpRight size={12} strokeWidth={2} /> : <ArrowDownRight size={12} strokeWidth={2} />}
                      {Math.abs(pct).toFixed(1)}%
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </section>

      </div>

      <button
        aria-label="Add to Money"
        onClick={() => setAdding(true)}
        className="absolute bottom-[calc(24px+env(safe-area-inset-bottom))] right-6 flex h-14 items-center gap-2 rounded-full bg-ink px-6 text-sm font-semibold text-white shadow-[0_12px_32px_rgba(17,17,19,0.28)]"
      >
        <Plus size={20} strokeWidth={2} />
        Add
      </button>
      {adding && (
        <div className="absolute inset-0 z-30 flex items-end bg-ink/30" onClick={() => setAdding(false)}>
          <div role="dialog" aria-label="Add to Money" onClick={(e) => e.stopPropagation()} className="w-full rounded-t-[32px] bg-white p-6 pb-[calc(32px+env(safe-area-inset-bottom))] shadow-card">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-semibold leading-7">Add to Money</h2>
              <button onClick={() => setAdding(false)} aria-label="Close" className="flex size-11 items-center justify-center rounded-full border border-ink/10">
                <X size={20} strokeWidth={2} />
              </button>
            </div>
            <div className="mt-4 flex flex-col gap-3">
              {[
                { label: 'Bank account', sub: 'Balance and debit card', go: () => navigate('/money/banks/new'), icon: Landmark, bg: 'color-mix(in srgb, var(--color-mod-money) 15%, transparent)', fg: 'var(--color-mod-money)' },
                { label: 'Wallet', sub: 'UPI, app wallet or cash', go: () => { setAdding(false); setAddingWallet(true); }, icon: Wallet, bg: 'color-mix(in srgb, var(--color-warn) 15%, transparent)', fg: 'var(--color-warn-text)' },
                { label: 'Credit card', sub: 'Limit, billing and due dates', go: () => navigate('/money/cards/new'), icon: CreditCard, bg: 'color-mix(in srgb, var(--color-mod-notes) 15%, transparent)', fg: 'var(--color-mod-notes)' },
                { label: 'Investment', sub: 'Mutual fund or stock', go: () => navigate('/money/investments/new'), icon: TrendingUp, bg: 'var(--color-accent-soft)', fg: 'var(--color-accent-strong)' },
              ].map((o) => (
                <button key={o.label} onClick={o.go} className="flex min-h-[72px] items-center gap-3 rounded-md border border-ink/10 px-4 text-left">
                  <span className="flex size-12 shrink-0 items-center justify-center rounded-md" style={{ background: o.bg, color: o.fg }}>
                    <o.icon size={22} strokeWidth={2} />
                  </span>
                  <span className="flex flex-col">
                    <span className="text-base font-semibold leading-5">{o.label}</span>
                    <span className="text-sm leading-5 text-ink/70">{o.sub}</span>
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
      {addingWallet && (
        <AddWalletSheet
          onAdd={(name, balance) => setWalletList((l) => { const n = [...l, { id: newId('w'), name, sub: 'Wallet', balance, bg: 'color-mix(in srgb, var(--color-mod-money) 15%, transparent)', fg: 'var(--color-mod-money)' }]; syncList(wallets, n); return n; })}
          onClose={() => setAddingWallet(false)}
        />
      )}
      {editing && <EditSheet {...editing} onClose={() => setEditing(null)} />}
    </div>
  );
}
