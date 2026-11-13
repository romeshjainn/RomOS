import { useEffect, useRef, useState } from 'react';
import { Check, Copy, ExternalLink, Pencil, Pin, Share2 } from 'lucide-react';
import { Sheet } from '@/features/documents/components/DocumentSheet';
import { categoryMeta, categoryOf, copyText, domainOf, linksStore, openLink, savedAt, shareLink } from '../data';
import type { SavedLink } from '../types';

export function LinkIcon({ link, size = 44 }: { link: SavedLink; size?: number }) {
  const m = categoryMeta(categoryOf(link));
  return (
    <span className="flex shrink-0 items-center justify-center rounded-lg" style={{ width: size, height: size, background: m.bg, color: m.fg }}>
      <m.icon size={size * 0.5} strokeWidth={2} />
    </span>
  );
}

export function LinkSheet({ link, onClose, onEdit, onTag }: { link: SavedLink; onClose: () => void; onEdit: () => void; onTag?: (tag: string) => void }) {
  const [copyState, setCopyState] = useState<'idle' | 'ok' | 'fail'>('idle');
  const [shareState, setShareState] = useState<'idle' | 'ok' | 'fail'>('idle');
  const [shareLabel, setShareLabel] = useState('Shared');
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const flash = (which: 'copy' | 'share', s: 'ok' | 'fail', r?: string) => {
    if (which === 'share') setShareLabel(r === 'copied' ? 'Link copied' : 'Shared');
    (which === 'copy' ? setCopyState : setShareState)(s);
    timers.current.push(setTimeout(() => (which === 'copy' ? setCopyState : setShareState)('idle'), 1500));
  };
  const m = categoryMeta(categoryOf(link));

  return (
    <Sheet
      title={link.title}
      label={m.label}
      onClose={onClose}
      footer={
        <>
          <button onClick={() => openLink(link.url)} className="flex h-12 grow items-center justify-center gap-2 rounded-full bg-ink text-sm font-semibold text-white">
            <ExternalLink size={17} strokeWidth={2} /> Open
          </button>
          <button onClick={onEdit} aria-label="Edit" className="flex size-12 shrink-0 items-center justify-center rounded-full bg-canvas text-ink">
            <Pencil size={18} strokeWidth={2} />
          </button>
        </>
      }
    >
      <div className="flex items-center gap-3 rounded-xl bg-canvas p-4">
        <LinkIcon link={link} size={48} />
        <div className="min-w-0 grow">
          <div className="text-xs text-ink/70">{link.siteName || domainOf(link.url)}</div>
          <div className="break-all text-sm font-semibold">{link.url}</div>
        </div>
      </div>

      <div className="flex gap-2 pt-3">
        <button
          onClick={async () => {
            const ok = await copyText(link.url);
            flash('copy', ok ? 'ok' : 'fail');
          }}
          className={`flex h-11 grow items-center justify-center gap-2 rounded-full text-sm font-semibold ${copyState === 'ok' ? 'bg-ok/15 text-ok-text' : copyState === 'fail' ? 'bg-danger/15 text-danger' : 'bg-canvas text-ink'}`}
        >
          {copyState === 'ok' ? <Check size={17} strokeWidth={2} /> : <Copy size={17} strokeWidth={2} />} {copyState === 'ok' ? 'Copied' : copyState === 'fail' ? "Couldn't copy" : 'Copy'}
        </button>
        <button
          onClick={async () => {
            const r = await shareLink(link.url, link.title);
            if (r === 'cancelled') return;
            flash('share', r === 'failed' ? 'fail' : 'ok', r);
          }}
          className={`flex h-11 grow items-center justify-center gap-2 rounded-full text-sm font-semibold ${shareState === 'ok' ? 'bg-ok/15 text-ok-text' : shareState === 'fail' ? 'bg-danger/15 text-danger' : 'bg-canvas text-ink'}`}
        >
          {shareState === 'ok' ? <Check size={17} strokeWidth={2} /> : <Share2 size={17} strokeWidth={2} />} {shareState === 'ok' ? shareLabel : shareState === 'fail' ? "Couldn't share" : 'Share'}
        </button>
        <button
          onClick={() => linksStore.togglePin(link.id)}
          aria-pressed={link.pinned}
          className={`flex h-11 grow items-center justify-center gap-2 rounded-full text-sm font-semibold ${link.pinned ? 'bg-warn/20 text-warn-text' : 'bg-canvas text-ink'}`}
        >
          <Pin size={17} strokeWidth={2} fill={link.pinned ? 'currentColor' : 'none'} /> {link.pinned ? 'Pinned' : 'Pin'}
        </button>
      </div>

      {(
        <div className="mt-4 rounded-xl border border-ink/5 px-4">
          <div className="py-3">
            <div className="text-xs text-ink/70">Saved</div>
            <div className="text-sm font-semibold">{savedAt(link.createdAt)}</div>
          </div>
          {link.author && (
            <div className="border-t border-ink/10 py-3">
              <div className="text-xs text-ink/70">By</div>
              <div className="text-sm font-semibold">{link.author}</div>
            </div>
          )}
          {link.description && (
            <div className="border-t border-ink/10 py-3">
              <div className="text-xs text-ink/70">Why I saved it</div>
              <div className="whitespace-pre-wrap text-sm">{link.description}</div>
            </div>
          )}
          {link.tags.length > 0 && (
            <div className="flex flex-wrap gap-2 border-t border-ink/10 py-3">
              {link.tags.map((t) => <button key={t} onClick={() => onTag?.(t)} aria-label={`Filter by ${t}`} className="flex h-11 items-center rounded-full bg-canvas px-4 text-xs font-semibold text-ink/70">#{t}</button>)}
            </div>
          )}
        </div>
      )}
    </Sheet>
  );
}
