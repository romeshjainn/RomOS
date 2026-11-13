import { useEffect } from 'react';
import { Capacitor } from '@capacitor/core';
import { LocalNotifications, type LocalNotificationSchema } from '@capacitor/local-notifications';
import { tasksStore, fromISO, addMonths } from '@/features/tasks/data';
import type { Repeat } from '@/features/tasks/types';
import { eventsStore, occurrencesBetween, occurrenceTitle } from '@/features/events/data';
import { documentsStore } from '@/features/documents/data';
import { goalsStore } from '@/features/goals/data';
import { decisionsStore } from '@/features/ideas/data';
import { savedCards, investments, inr } from '@/features/money/data';

const SETTINGS_KEY = 'romos.settings';
export const SETTINGS_EVENT = 'romos:settings';
const HORIZON_DAYS = 45;
const SUMMARY_DAYS = 30;
const MAX_NOTIFICATIONS = 400;
const DEFAULT_HOUR = 9;
const CHANNEL_ID = 'romos-reminders';

interface Planned {
  key: string;
  title: string;
  body: string;
  at: Date;
}

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const atTime = (d: Date, hhmm?: string) => {
  const [h, m] = hhmm ? hhmm.split(':').map(Number) : [DEFAULT_HOUR, 0];
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), h || 0, m || 0);
};
const shift = (d: Date, days: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + days);
const stepRepeat = (anchor: Date, repeat: Repeat, k: number) =>
  repeat === 'daily' ? shift(anchor, k) : repeat === 'weekly' ? shift(anchor, 7 * k) : repeat === 'monthly' ? addMonths(anchor, k) : addMonths(anchor, 12 * k);

function readSettings(): { remind: boolean; summary: string; checkinDay: string } {
  try {
    const s = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}') as { remind?: boolean; summary?: string; checkinDay?: string };
    return { remind: s.remind ?? true, summary: s.summary ?? '8:00', checkinDay: s.checkinDay ?? 'Sun' };
  } catch {
    return { remind: true, summary: '8:00', checkinDay: 'Sun' };
  }
}

function plan(now: Date, summary: string, checkinDay: string): Planned[] {
  const out: Planned[] = [];
  const today = startOfDay(now);
  const end = shift(today, HORIZON_DAYS);
  const dayCounts = new Map<string, { tasks: number; events: number }>();
  const bump = (d: Date, k: 'tasks' | 'events') => {
    const key = d.toDateString();
    const c = dayCounts.get(key) ?? { tasks: 0, events: 0 };
    c[k]++;
    dayCounts.set(key, c);
  };
  const add = (key: string, title: string, body: string, at: Date) => {
    if (at.getTime() > now.getTime() && at < shift(end, 8)) out.push({ key, title, body, at });
  };

  for (const t of tasksStore.getTasks()) {
    if (t.done || !t.due) continue;
    const anchor = fromISO(t.due);
    let d = anchor;
    for (let n = 0; n < 400 && d <= end; n++) {
      if (d >= today) {
        bump(d, 'tasks');
        add(`task:${t.id}:${d.getTime()}`, t.title, t.time ? 'Task due now' : 'Task due today', atTime(d, t.time));
      }
      if (t.repeat === 'none') break;
      d = stepRepeat(anchor, t.repeat, n + 1);
    }
  }

  for (const e of eventsStore.getSnapshot()) {
    for (const d of occurrencesBetween(e, today, shift(end, 8))) {
      if (d <= end) bump(d, 'events');
      if (e.remind === 'none') continue;
      const lead = e.remind === '1w' ? 7 : e.remind === '1d' ? 1 : 0;
      const when = lead ? atTime(shift(d, -lead)) : atTime(d, e.time);
      const body = lead === 7 ? 'In 1 week' : lead === 1 ? 'Tomorrow' : e.time ? 'Starting now' : 'Today';
      add(`event:${e.id}:${d.getTime()}`, occurrenceTitle({ entry: e, date: d }), body, when);
    }
  }

  for (const doc of documentsStore.getSnapshot()) {
    if (!doc.remind || !doc.expiryDate) continue;
    const exp = fromISO(doc.expiryDate);
    for (const lead of [30, 7]) add(`doc:${doc.id}:${lead}`, `${doc.title} expires in ${lead} days`, 'Renew it in time.', atTime(shift(exp, -lead)));
  }

  for (const g of goalsStore.getSnapshot()) {
    if (g.status !== 'active' || !g.targetDate) continue;
    const target = fromISO(g.targetDate);
    add(`goal:${g.id}:7`, `${g.title}: 1 week left`, 'Your target date is a week away.', atTime(shift(target, -7)));
    add(`goal:${g.id}:0`, `${g.title}: target date`, 'Today is your target date.', atTime(target));
  }

  const activeGoals = goalsStore.getSnapshot().filter((g) => g.status === 'active').length;
  const checkinDow = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(checkinDay);
  if (activeGoals && checkinDow >= 0) {
    for (let n = 0; n <= HORIZON_DAYS; n++) {
      const day = shift(today, n);
      if (day.getDay() === checkinDow) add(`goal-checkin:${day.getTime()}`, 'Goal check-in', `${activeGoals} active goal${activeGoals > 1 ? 's' : ''}. How are they going?`, atTime(day));
    }
  }

  for (const d of decisionsStore.getSnapshot()) {
    if (!d.remind || !d.reviewOn || d.outcome || d.verdict) continue;
    add(`decision:${d.id}`, 'Time to review a decision', d.question, atTime(fromISO(d.reviewOn)));
  }

  const monthDays = (day: number) =>
    [0, 1, 2].map((m) => {
      const last = new Date(today.getFullYear(), today.getMonth() + m + 1, 0).getDate();
      return new Date(today.getFullYear(), today.getMonth() + m, Math.min(day, last));
    });
  for (const c of savedCards) {
    if (c.type !== 'Credit' || !c.dueDay) continue;
    const name = `${c.bankName ?? c.product ?? 'Card'} ${c.last4 ? `•••• ${c.last4}` : ''}`.trim();
    const body = c.outstanding ? `Outstanding ${inr(c.outstanding)}` : 'Pay your credit card bill.';
    for (const due of monthDays(c.dueDay)) {
      add(`card:${c.id}:${due.getTime()}:1`, `${name} bill due tomorrow`, body, atTime(shift(due, -1)));
      add(`card:${c.id}:${due.getTime()}:0`, `${name} bill due today`, body, atTime(due));
    }
  }
  for (const i of investments) {
    if (!i.sip) continue;
    for (const due of monthDays(i.sip.day)) add(`sip:${i.id}:${due.getTime()}`, `SIP due: ${i.name}`, `${inr(i.sip.amount)} is scheduled today.`, atTime(due));
  }

  const limit = summary === 'Off' ? MAX_NOTIFICATIONS : MAX_NOTIFICATIONS - SUMMARY_DAYS;
  const picked = out.sort((a, b) => a.at.getTime() - b.at.getTime()).slice(0, limit);

  if (summary !== 'Off') {
    for (let n = 0; n < SUMMARY_DAYS; n++) {
      const day = shift(today, n);
      const at = atTime(day, summary);
      if (at.getTime() <= now.getTime()) continue;
      const c = dayCounts.get(day.toDateString());
      const parts = [c?.tasks ? `${c.tasks} task${c.tasks > 1 ? 's' : ''}` : '', c?.events ? `${c.events} event${c.events > 1 ? 's' : ''}` : ''].filter(Boolean);
      picked.push({ key: `summary:${day.getTime()}`, title: 'Good morning', body: parts.length ? `Today: ${parts.join(' and ')}.` : 'Nothing scheduled today.', at });
    }
  }
  return picked;
}

const hashId = (s: string) => {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) | 0;
  return (h & 0x7fffffff) || 1;
};

function toNotifications(items: Planned[]): LocalNotificationSchema[] {
  const used = new Set<number>();
  return items.map((p) => {
    let id = hashId(p.key);
    while (used.has(id)) id = (id % 0x7ffffffe) + 1;
    used.add(id);
    return { id, title: p.title, body: p.body, schedule: { at: p.at, allowWhileIdle: true }, channelId: CHANNEL_ID };
  });
}

let permission: 'unknown' | 'granted' | 'denied' = 'unknown';
let channelReady = false;

async function ensurePermission(): Promise<boolean> {
  if (permission === 'granted') return true;
  try {
    let p = await LocalNotifications.checkPermissions();
    if (p.display === 'prompt' || p.display === 'prompt-with-rationale') p = await LocalNotifications.requestPermissions();
    permission = p.display === 'granted' ? 'granted' : 'denied';
  } catch {
    permission = 'denied';
  }
  return permission === 'granted';
}

async function cancelAll() {
  const { notifications } = await LocalNotifications.getPending();
  if (notifications.length) await LocalNotifications.cancel({ notifications: notifications.map((n) => ({ id: n.id })) });
}

async function sync() {
  const { remind, summary, checkinDay } = readSettings();
  if (!remind) {
    await cancelAll();
    return;
  }
  if (!(await ensurePermission())) return;
  if (!channelReady && Capacitor.getPlatform() === 'android') {
    await LocalNotifications.createChannel({ id: CHANNEL_ID, name: 'Reminders', description: 'Tasks, events, expiries and money due dates', importance: 4 });
    channelReady = true;
  }
  const notifications = toNotifications(plan(new Date(), summary, checkinDay));
  await cancelAll();
  for (let i = 0; i < notifications.length; i += 100) await LocalNotifications.schedule({ notifications: notifications.slice(i, i + 100) });
}

let chain: Promise<void> = Promise.resolve();
let timer: ReturnType<typeof setTimeout> | undefined;
const requestSync = () => {
  clearTimeout(timer);
  timer = setTimeout(() => {
    chain = chain.then(sync).catch(() => undefined);
  }, 600);
};

const moneySignature = () =>
  JSON.stringify([
    savedCards.map((c) => [c.id, c.type, c.dueDay, c.last4, c.outstanding, c.bankName, c.product]),
    investments.map((i) => [i.id, i.name, i.sip]),
  ]);

/** Keeps local notifications in step with the module stores and Settings. No-op on web. */
export function useReminders() {
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    const unsubs = [
      tasksStore.subscribe(requestSync),
      eventsStore.subscribe(requestSync),
      documentsStore.subscribe(requestSync),
      goalsStore.subscribe(requestSync),
      decisionsStore.subscribe(requestSync),
    ];
    let sig = moneySignature();
    const checkMoney = () => {
      const next = moneySignature();
      if (next !== sig) {
        sig = next;
        requestSync();
      }
    };
    const poll = setInterval(checkMoney, 15_000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        checkMoney();
        requestSync();
      }
    };
    window.addEventListener(SETTINGS_EVENT, requestSync);
    window.addEventListener('storage', requestSync);
    document.addEventListener('visibilitychange', onVisible);
    requestSync();
    return () => {
      unsubs.forEach((u) => u());
      clearInterval(poll);
      clearTimeout(timer);
      window.removeEventListener(SETTINGS_EVENT, requestSync);
      window.removeEventListener('storage', requestSync);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);
}
