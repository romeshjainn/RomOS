import { useEffect, useState } from 'react';
import { copySensitive } from '@/services/clipboard';
import { Capacitor } from '@capacitor/core';
import { toast } from '@/components/common/Feedback';
import type { ReactNode } from 'react';
import { Check, Copy, ExternalLink, Eye, EyeOff, FileText, Pencil, RefreshCw, Share2, Star, X } from 'lucide-react';
import { DOC_KINDS, migrateLegacyFiles, useFileUrl, daysToExpiry, documentsStore, expiryLabel, expiryState, formatDate, maskNumber, openFile, shareFile } from '../data';
import type { DocItem, StoredFile } from '../types';
import { AttachmentViewer } from './AttachmentViewer';
import { useBackHandler } from '@/app/backStack';

export function Sheet({ title, label, onClose, children, footer, closeOnEscape = true }: { title: string; label: string; onClose: () => void; children: ReactNode; footer?: ReactNode; closeOnEscape?: boolean }) {
  useBackHandler(true, onClose);
  useEffect(() => {
    if (!closeOnEscape) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, closeOnEscape]);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center" role="dialog" aria-modal="true" aria-label={title}>
      <div onClick={onClose} className="absolute inset-0 bg-ink/30 backdrop-blur-[2px] transition-opacity duration-300 starting:opacity-0" />
      <div className="relative max-h-[92dvh] w-full max-w-[430px] overflow-y-auto rounded-t-xl bg-white px-6 pb-[calc(32px+env(safe-area-inset-bottom))] pt-3 shadow-card transition-transform duration-300 [scrollbar-width:none] starting:translate-y-full">
        <div className="mx-auto h-1 w-10 rounded-full bg-ink/15" />
        <div className="flex items-center justify-between pt-3">
          <span className="text-xs font-semibold uppercase tracking-[0.8px] text-ink/70">{label}</span>
          <button onClick={onClose} aria-label="Close" className="flex size-11 items-center justify-center rounded-full bg-canvas text-ink">
            <X size={20} strokeWidth={2} />
          </button>
        </div>
        <h2 className="font-display text-2xl font-semibold leading-8 tracking-[-0.5px]">{title}</h2>
        <div className="pt-4">{children}</div>
        {footer && <div className="flex gap-3 pt-6">{footer}</div>}
      </div>
    </div>
  );
}

export function ExpiryBadge({ doc }: { doc: DocItem }) {
  const s = expiryState(doc);
  const n = daysToExpiry(doc);
  if (s === 'none' || s === 'ok' || n === undefined) return null;
  return (
    <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${s === 'expired' ? 'bg-danger/15 text-danger' : 'bg-warn/20 text-warn-text'}`}>
      {expiryLabel(n)}
    </span>
  );
}

function Row({ label, children, trailing }: { label: string; children: ReactNode; trailing?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 border-t border-ink/10 py-3 first:border-t-0">
      <div className="min-w-0">
        <div className="text-xs text-ink/70">{label}</div>
        <div className="text-sm font-semibold">{children}</div>
      </div>
      {trailing}
    </div>
  );
}

function Thumb({ f }: { f: StoredFile }) {
  const url = useFileUrl(f);
  return url ? <img src={url} alt="" className="size-full object-cover" /> : null;
}

export function DocumentSheet({ doc, onClose, onEdit }: { doc: DocItem; onClose: () => void; onEdit: () => void }) {
  const [shown, setShown] = useState(false);
  const [copied, setCopied] = useState(false);
  const [viewing, setViewing] = useState<StoredFile | null>(null);
  const [renewing, setRenewing] = useState(false);
  const [newExpiry, setNewExpiry] = useState('');
  const today = new Date().toLocaleDateString('en-CA');
  const native = Capacitor.isNativePlatform();
  const meta = DOC_KINDS[doc.kind];

  useEffect(() => {
    void migrateLegacyFiles(doc.id);
  }, [doc.id]);

  const fileAction = (fn: (f: StoredFile) => Promise<void>, f: StoredFile) => void fn(f).catch(() => toast("Couldn't open file"));

  const renew = () => {
    if (!newExpiry || newExpiry < today) return;
    documentsStore.renew(doc.id, newExpiry);
    toast('Renewed. New record created.');
    setRenewing(false);
    onClose();
  };

  const copy = async () => {
    try {
      await copySensitive(doc.number);
    } catch {
      return;
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <>
      <Sheet
        title={doc.title}
        label={meta.label}
        onClose={onClose}
        closeOnEscape={!viewing && !renewing}
        footer={
          <>
          <button onClick={() => documentsStore.toggleFavorite(doc.id)} aria-label={doc.favorite ? 'Remove from favorites' : 'Add to favorites'} aria-pressed={!!doc.favorite} className={`flex size-12 shrink-0 items-center justify-center rounded-full ${doc.favorite ? 'bg-warn/20 text-warn-text' : 'bg-canvas text-ink'}`}>
            <Star size={19} strokeWidth={2} fill={doc.favorite ? 'currentColor' : 'none'} />
          </button>
          <button onClick={onEdit} className="flex h-12 grow items-center justify-center gap-2 rounded-full bg-ink text-sm font-semibold text-white">
            <Pencil size={17} strokeWidth={2} /> Edit
          </button>
          </>
        }
      >
        <div className="flex items-center gap-3 rounded-xl bg-canvas p-4">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-lg" style={{ background: meta.bg, color: meta.fg }}>
            <meta.icon size={24} strokeWidth={2} />
          </span>
          <div className="min-w-0 grow">
            <div className="text-xs text-ink/70">{meta.numberLabel}</div>
            <div className="break-words font-mono text-lg font-semibold tracking-wide">{doc.number ? (shown ? doc.number : maskNumber(doc.number)) : '—'}</div>
          </div>
          {doc.number && (
            <>
              <button onClick={() => setShown(!shown)} aria-label={shown ? 'Hide number' : 'Show number'} className="flex size-11 shrink-0 items-center justify-center rounded-full bg-white">
                {shown ? <EyeOff size={19} strokeWidth={2} /> : <Eye size={19} strokeWidth={2} />}
              </button>
              <button onClick={copy} aria-label="Copy number" className={`flex size-11 shrink-0 items-center justify-center rounded-full ${copied ? 'bg-ok/15 text-ok-text' : 'bg-white'}`}>
                {copied ? <Check size={19} strokeWidth={2} /> : <Copy size={19} strokeWidth={2} />}
              </button>
            </>
          )}
        </div>

        {doc.files.length > 0 && (
          <div className="grid grid-cols-2 gap-3 pt-4">
            {doc.files.map((f) => (
              <div key={f.id} className="relative aspect-[1.58] overflow-hidden rounded-lg border border-ink/10 bg-canvas">
                <button onClick={() => setViewing(f)} aria-label={`Open ${f.name}`} className="flex size-full items-center justify-center">
                  {f.type.startsWith('image/') ? (
                    <Thumb f={f} />
                  ) : (
                    <span className="flex max-w-full flex-col items-center gap-1 p-2 text-xs text-ink/70">
                      <FileText size={28} strokeWidth={2} />
                      <span className="max-w-full truncate">{f.name}</span>
                    </span>
                  )}
                </button>
                {f.label && <span className="pointer-events-none absolute left-1.5 top-1.5 rounded-full bg-ink/70 px-2 py-0.5 text-xs font-semibold text-white">{f.label}</span>}
                {f.type.startsWith('image/') && (
                  <button onClick={() => fileAction(shareFile, f)} aria-label={`Share ${f.name}`} className="absolute bottom-1 right-1 flex size-11 items-center justify-center rounded-full bg-white/90 shadow-sm">
                    <Share2 size={18} strokeWidth={2} />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}

        {doc.files.filter((f) => f.type === 'application/pdf').map((f) => (
          <div key={f.id} className="mt-3 flex items-center gap-2 rounded-lg bg-mod-events/15 p-3 text-mod-events">
            <FileText size={20} strokeWidth={2} className="shrink-0" />
            <span className="min-w-0 grow truncate text-sm font-semibold">{f.name}</span>
            <button onClick={() => fileAction(shareFile, f)} aria-label={`Share ${f.name}`} className="flex size-11 shrink-0 items-center justify-center rounded-full bg-white"><Share2 size={18} strokeWidth={2} /></button>
            {!native && <button onClick={() => fileAction(openFile, f)} aria-label={`Open ${f.name}`} className="flex size-11 shrink-0 items-center justify-center rounded-full bg-white"><ExternalLink size={18} strokeWidth={2} /></button>}
          </div>
        ))}

        <div className="mt-4 rounded-xl border border-ink/5 px-4">
          {doc.holder && <Row label="Name">{doc.holder}</Row>}
          {doc.issuer && <Row label="Issued by">{doc.issuer}</Row>}
          {doc.issueDate && <Row label="Issued on">{formatDate(doc.issueDate)}</Row>}
          {doc.expiryDate && (
            <Row label={doc.kind === 'insurance' ? 'Renews on' : 'Valid till'} trailing={<ExpiryBadge doc={doc} />}>
              {formatDate(doc.expiryDate)}
            </Row>
          )}
          {doc.linkedEmail && <Row label="Linked email"><span className="break-all">{doc.linkedEmail}</span></Row>}
          {doc.linkedMobile && <Row label="Linked mobile">{doc.linkedMobile}</Row>}
          {doc.renewedOn && <Row label="Renewed on">{formatDate(doc.renewedOn)}</Row>}
          {doc.notes && <Row label="Notes"><span className="whitespace-pre-wrap font-normal">{doc.notes}</span></Row>}
        </div>

        {doc.expiryDate && !doc.renewedOn && (
          <button onClick={() => { setNewExpiry(''); setRenewing(true); }} className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-canvas text-sm font-semibold text-ink">
            <RefreshCw size={17} strokeWidth={2} /> Mark as renewed
          </button>
        )}
      </Sheet>
      {viewing && <AttachmentViewer file={viewing} onClose={() => setViewing(null)} />}
      {renewing && (
        <Sheet
          title="New expiry date"
          label="Renew"
          onClose={() => setRenewing(false)}
          footer={
            <button onClick={renew} disabled={!newExpiry || newExpiry < today} className="h-12 grow rounded-full bg-ink text-sm font-semibold text-white disabled:opacity-50">
              Create renewed record
            </button>
          }
        >
          <p className="pb-3 text-sm text-ink/70">Creates a new record with the same details. The old one is kept, marked as renewed and removed from Needs attention. Attached files stay with the old record.</p>
          <label className="flex h-14 items-center rounded-lg border border-ink/10 bg-white px-4 shadow-sm focus-within:ring-2 focus-within:ring-mod-docs/30">
            <input type="date" value={newExpiry} min={today} onChange={(e) => setNewExpiry(e.target.value)} aria-label="New expiry date" className="min-w-0 grow bg-transparent text-base outline-none" />
          </label>
        </Sheet>
      )}
    </>
  );
}
