import { registerPersisted } from '@/services/persist';
import { toastUndo } from '@/components/common/Feedback';
import { siAmericanexpress, siAxisbank, siHdfcbank, siIcicibank, siMastercard, siVisa } from 'simple-icons';
import type { SimpleIcon } from 'simple-icons';

export const inr = (n: number) => (n < 0 && Math.round(n) !== 0 ? '−₹' : '₹') + Math.abs(Math.round(n)).toLocaleString('en-IN');

export const networks: Record<string, SimpleIcon | undefined> = { Visa: siVisa, Mastercard: siMastercard, Amex: siAmericanexpress };
export const networkNames = ['Visa', 'Mastercard', 'RuPay', 'Amex'];

export interface Bank {
  id: string;
  name: string;
  color: string;
  icon?: SimpleIcon;
}

export const banks: Bank[] = [
  { id: 'hdfc', name: 'HDFC Bank', color: '#004B8D', icon: siHdfcbank },
  { id: 'icici', name: 'ICICI Bank', color: '#F37021', icon: siIcicibank },
  { id: 'sbi', name: 'SBI', color: '#22409A' },
  { id: 'axis', name: 'Axis Bank', color: '#971A4D', icon: siAxisbank },
  { id: 'amex', name: 'American Express', color: '#2E77BC', icon: siAmericanexpress },
  { id: 'kotak', name: 'Kotak', color: '#ED1C24' },
  { id: 'idfc', name: 'IDFC FIRST', color: '#9C1D26' },
  { id: 'other', name: 'Other', color: '#454B57' },
];

export const bankById = (id: string, name?: string) => {
  const b = banks.find((x) => x.id === id) ?? banks[banks.length - 1];
  return name ? { ...b, name } : b;
};

export type CardType = 'Credit' | 'Debit';

export interface SavedCard {
  id: string;
  bankId: string;
  bankName?: string;
  product: string;
  type: CardType;
  last4: string;
  number?: string;
  cvv?: string;
  pin?: string;
  holder: string;
  network: string;
  expiry: string;
  limit?: number;
  outstanding?: number;
  balance?: number;
  billingDay?: number;
  dueDay?: number;
}

export const cardAmount = (c: SavedCard) =>
  c.type === 'Credit'
    ? { label: 'Available limit', amount: (c.limit ?? 0) - (c.outstanding ?? 0) }
    : { label: 'Balance', amount: c.balance ?? 0 };

export const savedCards: SavedCard[] = [];

export type InvestmentKind = 'mf' | 'stock';

export interface Investment {
  id: string;
  kind: InvestmentKind;
  name: string;
  code: string;
  qty: number;
  avg: number;
  current: number;
  sip?: { amount: number; day: number };
}

export const investments: Investment[] = [];

export const invested = (i: Investment) => i.qty * i.avg;
export const currentValue = (i: Investment) => i.qty * i.current;

export interface DebitCard {
  product: string;
  last4: string;
  number?: string;
  cvv?: string;
  pin?: string;
  holder: string;
  network: string;
  expiry: string;
  /** grid / matrix card values, grid[row][col] */
  grid?: string[][];
}

export interface BankAccount {
  id: string;
  bankId: string;
  bankName?: string;
  kind: string;
  last4: string;
  accountNumber?: string;
  ifsc?: string;
  branch?: string;
  balance: number;
  debitCard?: DebitCard;
}

export const bankAccounts: BankAccount[] = [];

export const debitCardOf = (a: BankAccount): SavedCard | undefined =>
  a.debitCard && { id: `d-${a.id}`, bankId: a.bankId, bankName: a.bankName, type: 'Debit', balance: a.balance, ...a.debitCard };

export interface Wallet {
  id: string;
  name: string;
  sub: string;
  balance: number;
  bg: string;
  fg: string;
}

export const wallets: Wallet[] = [];

const moneyListeners = new Set<() => void>();
export const subscribeMoney = (l: () => void) => {
  moneyListeners.add(l);
  return () => {
    moneyListeners.delete(l);
  };
};
const notifyMoney = () => moneyListeners.forEach((l) => l());

export const saveItem = <T extends { id: string }>(list: T[], item: T) => {
  const i = list.findIndex((x) => x.id === item.id);
  if (i >= 0) list[i] = item;
  else list.push(item);
  notifyMoney();
};

export const removeItem = <T extends { id: string }>(list: T[], id: string) => {
  const i = list.findIndex((x) => x.id === id);
  if (i >= 0) list.splice(i, 1);
  notifyMoney();
};

export const syncList = <T>(list: T[], next: T[]) => {
  list.splice(0, list.length, ...next);
  notifyMoney();
};

export const removeWithUndo = <T extends { id: string }>(list: T[], id: string, message: string) => {
  const index = list.findIndex((x) => x.id === id);
  if (index < 0) return;
  const snapshot = { ...list[index] };
  removeItem(list, id);
  toastUndo(message, () => {
    if (list.some((x) => x.id === snapshot.id)) return;
    list.splice(Math.min(index, list.length), 0, snapshot);
    notifyMoney();
  });
};

export const newId = (prefix: string) => `${prefix}${crypto.randomUUID()}`;

export const readSetting = <T>(key: string, fallback: T): T => {
  try {
    const v = (JSON.parse(localStorage.getItem('romos.settings') ?? '{}') as Record<string, unknown>)[key];
    return (v ?? fallback) as T;
  } catch {
    return fallback;
  }
};

export const luhnValid = (digits: string) => {
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let d = Number(digits[digits.length - 1 - i]);
    if (i % 2 === 1) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
  }
  return sum % 10 === 0;
};

export const numberHint = (digits: string) => {
  if (!digits) return '';
  if (digits.length < 13) return 'Card numbers have 13–19 digits';
  if (!luhnValid(digits)) return 'Number looks off — double-check it';
  return '';
};

export const expiryCheck = (expiry: string) => {
  if (!expiry) return { invalid: '', expired: '' };
  const m = /^(\d{2})\/(\d{2})$/.exec(expiry);
  if (!m || +m[1] < 1 || +m[1] > 12) return { invalid: 'Use MM/YY', expired: '' };
  const now = new Date();
  const cur = (now.getFullYear() % 100) * 12 + now.getMonth() + 1;
  return { invalid: '', expired: +m[2] * 12 + +m[1] < cur ? 'Card has expired' : '' };
};

const dim = (y: number, m: number) => new Date(y, m + 1, 0).getDate();

export const dueStatus = (c: SavedCard, now = new Date()): { text: string; tone: 'ok' | 'warn' | 'bad' } | null => {
  if (!c.dueDay || (c.outstanding ?? 0) <= 0) return null;
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const at = (y: number, m: number, d: number) => new Date(y, m, Math.min(d, dim(y, m)));
  let due: Date;
  if (c.billingDay) {
    let bill = at(today.getFullYear(), today.getMonth(), c.billingDay);
    if (bill > today) bill = at(today.getFullYear(), today.getMonth() - 1, c.billingDay);
    due = at(bill.getFullYear(), bill.getMonth(), c.dueDay);
    if (due <= bill) due = at(bill.getFullYear(), bill.getMonth() + 1, c.dueDay);
  } else {
    due = at(today.getFullYear(), today.getMonth(), c.dueDay);
    if (due < today) due = at(today.getFullYear(), today.getMonth() + 1, c.dueDay);
  }
  const diff = Math.round((due.getTime() - today.getTime()) / 86400000);
  if (diff < 0) return { text: 'Overdue', tone: 'bad' };
  if (diff === 0) return { text: 'Due today', tone: 'bad' };
  return { text: `Due in ${diff} day${diff === 1 ? '' : 's'}`, tone: diff <= 3 ? 'warn' : 'ok' };
};

registerPersisted('money', {
  get: () => ({ savedCards, investments, bankAccounts, wallets }),
  set: (v: { savedCards: SavedCard[]; investments: Investment[]; bankAccounts: BankAccount[]; wallets: typeof wallets }) => {
    syncList(savedCards, v.savedCards ?? savedCards);
    syncList(investments, v.investments ?? investments);
    syncList(bankAccounts, v.bankAccounts ?? bankAccounts);
    syncList(wallets, v.wallets ?? wallets);
  },
  subscribe: (l) => {
    moneyListeners.add(l);
    return () => {
      moneyListeners.delete(l);
    };
  },
});
