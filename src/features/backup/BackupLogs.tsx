import { useState } from 'react';
import { ChevronDown, ScrollText, Trash2 } from 'lucide-react';
import { clearLog, logPath, useBackupLog } from './backupLog';
import type { LogLevel } from './backupLog';

const dot: Record<LogLevel, string> = { info: 'bg-ok', warn: 'bg-warn', error: 'bg-danger' };

export function BackupLogs() {
  const logs = useBackupLog();
  const [open, setOpen] = useState(false);

  return (
    <section className="px-6 pt-6">
      <div className="rounded-xl border border-ink/5 bg-white shadow-card">
        <button onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex min-h-14 w-full items-center gap-3 px-4 text-left">
          <ScrollText size={20} strokeWidth={2} className="shrink-0 text-ink/60" />
          <span className="grow">
            <span className="block text-sm font-semibold">Backup logs</span>
            <span className="block text-xs text-ink/70">{logs.length ? `${logs.length} entries · also saved to ${logPath}` : 'Nothing logged yet'}</span>
          </span>
          <ChevronDown size={18} strokeWidth={2} className={`shrink-0 text-ink/60 transition-transform ${open ? 'rotate-180' : ''}`} />
        </button>
        {open && (
          <div className="border-t border-ink/5 px-4 pb-2">
            {logs.length === 0 ? (
              <p className="py-4 text-xs text-ink/70">Backup, restore, export and import events appear here.</p>
            ) : (
              <>
                <ul className="max-h-80 overflow-y-auto [scrollbar-width:none]">
                  {logs.map((e) => (
                    <li key={e.id} className="flex gap-3 border-b border-ink/5 py-3 last:border-0">
                      <span className={`mt-1.5 size-2 shrink-0 rounded-full ${dot[e.level]}`} />
                      <div className="min-w-0">
                        <p className="break-words text-xs">{e.msg}</p>
                        <p className="pt-0.5 text-[11px] text-ink/60">
                          {e.kind} · {new Date(e.at).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', second: '2-digit' })}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
                <button onClick={clearLog} className="flex h-11 items-center gap-2 text-xs font-semibold text-danger">
                  <Trash2 size={16} strokeWidth={2} />
                  Clear logs
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
