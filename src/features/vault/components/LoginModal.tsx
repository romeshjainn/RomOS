import { useEffect, useState } from 'react';
import { copySensitive } from '@/services/clipboard';
import type { ReactNode } from 'react';
import { ArrowUpRight, Check, Copy, Eye, EyeOff, FileText, ShieldAlert, ShieldCheck, Star, Trash2, X } from 'lucide-react';
import { openExternal } from '@/services/openExternal';
import { openStored } from '@/services/fileStore';
import { BrandIcon } from './BrandIcon';
import type { Login } from '../types';
import { useBackHandler } from '@/app/backStack';
import { confirmSheet } from '@/components/common/Feedback';

interface LoginModalProps {
  login: Login;
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onToggleFavorite: () => void;
}

const host = (url: string) => url.replace(/^https?:\/\//, '').replace(/\/.*$/, '');

function IconButton({ label, onClick, children, active }: { label: string; onClick: () => void; children: ReactNode; active?: boolean }) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      className={`flex size-11 shrink-0 items-center justify-center rounded-full transition-colors ${
        active ? 'bg-ok/15 text-ok-text' : 'bg-white text-ink'
      }`}
    >
      {children}
    </button>
  );
}

export function LoginModal({ login, onClose, onEdit, onDelete, onToggleFavorite }: LoginModalProps) {
  const [revealed, setRevealed] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [fileError, setFileError] = useState('');

  useBackHandler(true, onClose);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const copy = async (key: string, text: string) => {
    try {
      await copySensitive(text);
    } catch {
      return;
    }
    setCopiedKey(key);
    setTimeout(() => setCopiedKey((k) => (k === key ? null : k)), 1500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center" role="dialog" aria-modal="true" aria-label={`${login.name} details`}>
      <div onClick={onClose} className="absolute inset-0 bg-ink/30 backdrop-blur-[2px] transition-opacity duration-300 starting:opacity-0" />

      <div className="relative max-h-[92dvh] w-full max-w-[430px] overflow-y-auto rounded-t-xl bg-white px-6 pb-[calc(32px+env(safe-area-inset-bottom))] pt-3 shadow-card transition-transform duration-300 [scrollbar-width:none] starting:translate-y-full">
        <div className="mx-auto h-1 w-10 rounded-full bg-ink/15" />

        <div className="flex items-center justify-between pt-3">
          <span className="text-xs font-semibold uppercase tracking-[0.8px] text-ink/70">Login details</span>
          <div className="flex items-center gap-2">
            <button
              onClick={onToggleFavorite}
              aria-label={login.favorite ? 'Remove from favorites' : 'Add to favorites'}
              aria-pressed={!!login.favorite}
              className={`flex size-11 items-center justify-center rounded-full transition-colors ${
                login.favorite ? 'bg-warn/20 text-warn-text' : 'bg-canvas text-ink'
              }`}
            >
              <Star size={20} strokeWidth={2} fill={login.favorite ? 'currentColor' : 'none'} />
            </button>
            <button onClick={onClose} aria-label="Close" className="flex size-11 items-center justify-center rounded-full bg-canvas">
              <X size={20} strokeWidth={2} />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-4 pt-2">
          <BrandIcon icon={login.icon} size={64} />
          <div className="flex min-w-0 flex-col gap-0.5">
            <h2 className="truncate font-display text-[17px] font-semibold">{login.name || 'Untitled'}</h2>
            <span className="truncate text-sm text-ink/70">{login.url ? host(login.url) : 'No website'}</span>
          </div>
          {login.url && (
            <a
              href={login.url}
              onClick={(e) => {
                e.preventDefault();
                void openExternal(login.url);
              }}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Go to ${login.name}`}
              className="ml-auto flex size-11 shrink-0 items-center justify-center rounded-full bg-ink text-white"
            >
              <ArrowUpRight size={20} strokeWidth={2} />
            </a>
          )}
        </div>

        <ul className="mt-4 flex flex-wrap gap-2">
          <li className="flex h-8 items-center gap-1.5 rounded-full border border-ink/10 bg-canvas pl-2.5 pr-3 text-xs font-semibold text-ink/80">
            {login.twoFA ? (
              <ShieldCheck size={14} strokeWidth={2} className="text-ok-text" />
            ) : (
              <ShieldAlert size={14} strokeWidth={2} className="text-warn-text" />
            )}
            {login.twoFA ? '2FA enabled' : '2FA off'}
          </li>
          {login.codes?.map((c) => (
            <li key={c.id ?? c.url ?? c.name}>
              <button
                disabled={!c.id}
                onClick={() => {
                  setFileError('');
                  openStored({ id: c.id!, name: c.name, type: c.type || 'application/pdf', size: c.size }).catch((e: Error) => setFileError(e.message));
                }}
                aria-label={`Open ${c.name}`}
                className="flex h-8 max-w-[150px] items-center gap-1.5 rounded-full border border-ink/10 bg-canvas pl-2.5 pr-3 text-xs font-semibold text-ink/80"
              >
                <FileText size={14} strokeWidth={2} className="shrink-0 text-mod-events" />
                <span className="truncate">{c.name.replace(/\.pdf$/i, '')}</span>
              </button>
            </li>
          ))}
        </ul>
        {fileError && <p role="alert" className="pt-2 text-xs text-danger">{fileError}</p>}

        <div className="mt-4 rounded-xl bg-canvas px-4">
          <div className="flex min-h-[68px] items-center gap-3">
            <div className="flex min-w-0 grow flex-col gap-0.5">
              <span className="text-xs text-ink/70">Username</span>
              <span className={`truncate text-sm ${login.username ? 'font-semibold' : 'text-ink/70'}`}>{login.username || 'No username'}</span>
            </div>
            {login.username && (
              <IconButton label="Copy username" onClick={() => copy('u', login.username)} active={copiedKey === 'u'}>
                {copiedKey === 'u' ? <Check size={20} strokeWidth={2} /> : <Copy size={20} strokeWidth={2} />}
              </IconButton>
            )}
          </div>

          {login.url && (
            <div className="flex min-h-[68px] items-center gap-3 border-t border-ink/10">
              <div className="flex min-w-0 grow flex-col gap-0.5">
                <span className="text-xs text-ink/70">Website</span>
                <span className="truncate text-sm font-semibold">{host(login.url)}</span>
              </div>
              <IconButton label="Copy website" onClick={() => copy('w', login.url)} active={copiedKey === 'w'}>
                {copiedKey === 'w' ? <Check size={20} strokeWidth={2} /> : <Copy size={20} strokeWidth={2} />}
              </IconButton>
            </div>
          )}

          <div className="flex min-h-[68px] items-center gap-3 border-t border-ink/10">
            <div className="flex min-w-0 grow flex-col gap-0.5">
              <span className="text-xs text-ink/70">Password</span>
              <span className="truncate text-sm font-semibold">{revealed ? login.password : '••••••••••••'}</span>
            </div>
            <IconButton label={revealed ? 'Hide password' : 'Show password'} onClick={() => setRevealed((r) => !r)}>
              {revealed ? <EyeOff size={20} strokeWidth={2} /> : <Eye size={20} strokeWidth={2} />}
            </IconButton>
            <IconButton label="Copy password" onClick={() => copy('p', login.password)} active={copiedKey === 'p'}>
              {copiedKey === 'p' ? <Check size={20} strokeWidth={2} /> : <Copy size={20} strokeWidth={2} />}
            </IconButton>
          </div>

          {(login.linkedEmails?.length ? login.linkedEmails : ['']).map((value, i) => (
            <div key={`e${i}`} className="flex min-h-[68px] items-center gap-3 border-t border-ink/10">
              <div className="flex min-w-0 grow flex-col gap-0.5">
                <span className="text-xs text-ink/70">Linked email</span>
                <span className={`truncate text-sm ${value ? 'font-semibold' : 'text-ink/70'}`}>{value || 'Not added'}</span>
              </div>
              {value && (
                <IconButton label={`Copy linked email ${value}`} onClick={() => copy(`e${i}`, value)} active={copiedKey === `e${i}`}>
                  {copiedKey === `e${i}` ? <Check size={20} strokeWidth={2} /> : <Copy size={20} strokeWidth={2} />}
                </IconButton>
              )}
            </div>
          ))}

          {(login.phones?.length ? login.phones : ['']).map((value, i) => (
            <div key={`m${i}`} className="flex min-h-[68px] items-center gap-3 border-t border-ink/10">
              <div className="flex min-w-0 grow flex-col gap-0.5">
                <span className="text-xs text-ink/70">Mobile number</span>
                <span className={`truncate text-sm ${value ? 'font-semibold' : 'text-ink/70'}`}>{value || 'Not added'}</span>
              </div>
              {value && (
                <IconButton label={`Copy mobile number ${value}`} onClick={() => copy(`m${i}`, value)} active={copiedKey === `m${i}`}>
                  {copiedKey === `m${i}` ? <Check size={20} strokeWidth={2} /> : <Copy size={20} strokeWidth={2} />}
                </IconButton>
              )}
            </div>
          ))}

          {login.notes?.trim() && (
            <div className="flex min-h-[68px] items-center gap-3 border-t border-ink/10 py-3">
              <div className="flex min-w-0 grow flex-col gap-0.5">
                <span className="text-xs text-ink/70">Notes</span>
                <span className="whitespace-pre-wrap break-words text-sm font-semibold">{login.notes}</span>
              </div>
              <IconButton label="Copy notes" onClick={() => copy('n', login.notes ?? '')} active={copiedKey === 'n'}>
                {copiedKey === 'n' ? <Check size={20} strokeWidth={2} /> : <Copy size={20} strokeWidth={2} />}
              </IconButton>
            </div>
          )}
        </div>

        <div className="mt-6 flex gap-3">
          <button
            onClick={async () => {
              const ok = await confirmSheet({
                title: `Delete ${login.name || 'this login'}?`,
                message: 'You can undo this for a few seconds.',
                confirmLabel: 'Delete',
                danger: true,
              });
              if (ok) onDelete();
            }}
            className="flex h-12 grow items-center justify-center gap-2 rounded-full bg-danger/15 text-sm font-semibold text-danger"
          >
            <Trash2 size={18} strokeWidth={2} />
            Delete
          </button>
          <button onClick={onEdit} className="h-12 grow rounded-full border border-ink/10 bg-white text-sm font-semibold">
            Edit
          </button>
        </div>
      </div>
    </div>
  );
}
