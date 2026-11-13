import { useCallback, useEffect, useState } from 'react';
import { disableBiometric, hasPin, setupPin } from '@/features/lock/lockService';
import { deleteBackupFile, exportBackupFile, importBackupText } from '@/features/backup';
import { eraseAllFiles } from '@/services/fileStore';
import { applyScreenSecurity } from './screenSecurity';

const KEY = 'romos.settings';

export const accents = ['#8ECDF8', '#9BE3C4', '#C4B5FD', '#FDBA8C', '#FDA4AF'];

export const defaults = {
  bio: true,
  blur: true,
  vault: true,
  remind: true,
  backup: true,
  theme: 'Light',
  accent: accents[0],
  startPage: 'Home',
  hiddenApps: [] as string[],
  autoLock: '1 min',
  textSize: 'Default',
  summary: '8:00',
  language: 'English',
  currency: 'INR ₹',
  hideBalances: false,
  notesSort: 'Newest',
  journalPrompt: true,
  checkinDay: 'Sun',
  clipboardClear: '30 sec',
  wipeVaultOnLock: true,
  allowScreenshots: false,
};

export type Settings = typeof defaults;

const textScale: Record<string, string> = { Small: '15px', Default: '16px', Large: '18px' };

function load(): Settings {
  try {
    return { ...defaults, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') };
  } catch {
    return defaults;
  }
}

function applyThemeColor(theme: string) {
  const dark = theme === 'Dark' || (theme === 'System' && !!window.matchMedia?.('(prefers-color-scheme: dark)').matches);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#1b1b1f' : '#f8f9fb');
}

if (typeof document !== 'undefined') {
  applyThemeColor(load().theme);
  applyScreenSecurity(load().allowScreenshots);
}

export function useSettings() {
  const [settings, setSettings] = useState<Settings>(load);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(settings));
    } catch {
      /* storage unavailable */
    }
    applyThemeColor(settings.theme);
    applyScreenSecurity(settings.allowScreenshots);
    document.documentElement.style.fontSize = textScale[settings.textSize] ?? '16px';
    window.dispatchEvent(new Event('romos:settings'));
  }, [settings]);

  const patch = useCallback((p: Partial<Settings>) => setSettings((s) => ({ ...s, ...p })), []);
  const reset = useCallback(() => setSettings(defaults), []);
  return { settings, patch, reset };
}

export function useHiddenApps(): string[] {
  const read = () => load().hiddenApps;
  const [hidden, setHidden] = useState<string[]>(read);
  useEffect(() => {
    const on = () => setHidden(read());
    window.addEventListener('romos:settings', on);
    return () => window.removeEventListener('romos:settings', on);
  }, []);
  return hidden;
}

export function useHideBalances(): boolean {
  const read = () => load().hideBalances;
  const [hide, setHide] = useState<boolean>(read);
  useEffect(() => {
    const on = () => setHide(read());
    window.addEventListener('romos:settings', on);
    return () => window.removeEventListener('romos:settings', on);
  }, []);
  return hide;
}

export const getPin = () => (hasPin() ? 'set' : null);

export const savePin = (pin: string) => {
  void setupPin(pin);
};

export const exportAll = () => exportBackupFile();

export async function importAll(input: File | File[]): Promise<number> {
  const picked = Array.isArray(input) ? input : [input];
  const file = picked.find((f) => /\.json$/i.test(f.name)) ?? picked[0];
  const archives = picked.filter((f) => f !== file);
  let parsed: unknown;
  try {
    parsed = JSON.parse(await file.text());
  } catch {
    throw new Error('Not a valid JSON file');
  }
  const p = parsed as { app?: unknown; data?: unknown; enc?: unknown };
  if (p && p.app === 'RomOS' && typeof p.enc === 'string') return importBackupText(JSON.stringify(parsed), archives);
  if (!p || p.app !== 'RomOS' || typeof p.data !== 'object' || p.data === null || Array.isArray(p.data)) {
    throw new Error('Not a RomOS export');
  }
  throw new Error('This older unencrypted export is not supported. Use a backup exported from this version.');
}

export async function eraseAll() {
  await disableBiometric().catch(() => undefined);
  await deleteBackupFile();
  await eraseAllFiles();
  await new Promise<void>((res) => {
    const r = indexedDB.deleteDatabase('romos');
    r.onsuccess = r.onerror = r.onblocked = () => res();
  });
  localStorage.clear();
  window.location.replace(window.location.pathname);
}
