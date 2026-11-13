import { useSyncExternalStore } from 'react';
import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';

export type LogKind = 'backup' | 'restore' | 'export' | 'import' | 'encryption';
export type LogLevel = 'info' | 'warn' | 'error';
export interface LogEntry {
  id: number;
  at: number;
  kind: LogKind;
  level: LogLevel;
  msg: string;
}

const KEY = 'romos.backupLog';
const MAX = 200;
const LOG_FILE = 'RomOS/backup-log.txt';

const load = (): LogEntry[] => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
};

let entries: LogEntry[] = load();
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const persist = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify(entries));
  } catch {
    /* storage unavailable */
  }
};

const fileLine = (e: LogEntry) => `${new Date(e.at).toISOString()} [${e.level.toUpperCase()}] ${e.kind}: ${e.msg}\n`;

export function addLog(kind: LogKind, level: LogLevel, msg: string) {
  const e: LogEntry = { id: Date.now() * 1000 + Math.floor(Math.random() * 1000), at: Date.now(), kind, level, msg };
  entries = [e, ...entries].slice(0, MAX);
  persist();
  emit();
  if (!Capacitor.isNativePlatform()) return;
  void Filesystem.appendFile({ path: LOG_FILE, directory: Directory.Documents, encoding: Encoding.UTF8, data: fileLine(e) }).catch(() =>
    Filesystem.writeFile({ path: LOG_FILE, directory: Directory.Documents, encoding: Encoding.UTF8, recursive: true, data: fileLine(e) }).catch(() => undefined),
  );
}

export function clearLog() {
  entries = [];
  persist();
  emit();
  if (Capacitor.isNativePlatform()) void Filesystem.deleteFile({ path: LOG_FILE, directory: Directory.Documents }).catch(() => undefined);
}

export const logPath = 'Documents/RomOS/backup-log.txt';

export const useBackupLog = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
    () => entries,
  );
