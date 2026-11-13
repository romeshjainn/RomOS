import { useEffect, useState } from 'react';
import { backupEnabled, relativeTime, useBackupStatus } from './backupStore';

export function BackupLine() {
  const { lastAt, state, error } = useBackupStatus();
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 30_000);
    return () => clearInterval(t);
  }, []);

  const text =
    state === 'saving'
      ? 'Backing up…'
      : state === 'unavailable' && !lastAt
        ? 'Phone only'
        : !backupEnabled()
          ? lastAt
            ? `Backup off · ${relativeTime(lastAt)}`
            : 'Backup off'
          : state === 'error'
            ? 'Backup failed'
            : state === 'warning'
              ? error
            : lastAt
              ? `Backed up ${relativeTime(lastAt)}`
              : 'No backup yet';

  return <p className="mt-0.5 truncate text-xs text-ink/60">{text}</p>;
}
