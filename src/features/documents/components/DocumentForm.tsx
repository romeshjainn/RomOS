import { useState } from 'react';
import { deleteFile } from '@/services/fileStore';
import { useProfile } from '@/features/settings/profileStore';
import { confirmSheet, toastUndo } from '@/components/common/Feedback';
import { useDirtyGuard, useIsDirty } from '@/app/useDirtyGuard';
import type { FocusEvent, ReactNode } from 'react';
import { vaultStore } from '@/features/vault/vaultStore';
import { Bell, Building2, CalendarCheck, CalendarDays, ChevronLeft, Hash, Mail, Phone, StickyNote, Star, Tag, Trash2, User } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { DOC_KINDS, DOC_KIND_ORDER, documentsStore } from '../data';
import type { DocItem, DocKind, StoredFile } from '../types';
import { AttachmentPicker } from './AttachmentPicker';
import { AttachmentViewer } from './AttachmentViewer';
import { FieldError, scrollToFirstError } from '@/components/common/FieldError';

const KIND_HINTS: Partial<Record<DocKind, { test: RegExp; message: string }>> = {
  pan: { test: /^[A-Z]{5}\d{4}[A-Z]$/, message: 'PAN is usually 5 letters, 4 digits, 1 letter (ABCDE1234F).' },
  aadhaar: { test: /^\d{12}$/, message: 'Aadhaar is usually 12 digits.' },
  passport: { test: /^[A-Z]\d{7}$/, message: 'Passport is usually 1 letter followed by 7 digits.' },
};

const rowClass =
  'flex h-14 min-w-0 items-center gap-3 rounded-lg border border-ink/10 bg-white px-4 shadow-sm focus-within:ring-2 focus-within:ring-mod-docs/30';
const inputClass = 'min-w-0 grow bg-transparent text-base outline-none placeholder:text-ink/60';

function Field({ label, error, children }: { label: string; error?: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-xs font-semibold text-ink/70">{label}</span>
      {children}
      <FieldError message={error} />
    </div>
  );
}

function Row({ icon: Icon, children, invalid = false }: { icon: LucideIcon; children: ReactNode; invalid?: boolean }) {
  return (
    <div className={`${rowClass}${invalid ? ' border-danger!' : ''}`}>
      <Icon size={20} strokeWidth={2} className="shrink-0 text-ink/60" />
      {children}
    </div>
  );
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const rankValues = (lists: string[][]) => {
  const counts = new Map<string, number>();
  for (const list of lists) for (const v of new Set(list.map((x) => x.trim()).filter(Boolean))) counts.set(v, (counts.get(v) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([v]) => v);
};

function Suggestions({ values, current, onPick }: { values: string[]; current: string; onPick: (v: string) => void }) {
  const shown = values.filter((v) => v.toLowerCase() !== current.trim().toLowerCase()).slice(0, 6);
  if (!shown.length) return null;
  return (
    <div className="flex flex-wrap gap-2" aria-label="Suggestions from Vault">
      {shown.map((v) => (
        <button key={v} type="button" onClick={() => onPick(v)} className="flex h-11 max-w-full items-center rounded-full bg-mod-docs/15 px-4 text-sm font-semibold text-ink">
          <span className="truncate">{v}</span>
        </button>
      ))}
    </div>
  );
}

export function DocumentForm({ doc, initialKind, onClose }: { doc?: DocItem; initialKind?: DocKind; onClose: () => void }) {
  const [kind, setKind] = useState<DocKind>(doc?.kind ?? initialKind ?? 'aadhaar');
  const [title, setTitle] = useState(doc?.title ?? '');
  const profile = useProfile();
  const [holder, setHolder] = useState(doc?.holder ?? profile.name);
  const [number, setNumber] = useState(doc?.number ?? '');
  const [issuer, setIssuer] = useState(doc?.issuer ?? '');
  const [issueDate, setIssueDate] = useState(doc?.issueDate ?? '');
  const [expiryDate, setExpiryDate] = useState(doc?.expiryDate ?? '');
  const [notes, setNotes] = useState(doc?.notes ?? '');
  const [linkedEmail, setLinkedEmail] = useState(doc?.linkedEmail ?? '');
  const [linkedMobile, setLinkedMobile] = useState(doc?.linkedMobile ?? '');
  const vaultLogins = vaultStore.getSnapshot();
  const emailSuggestions = rankValues(vaultLogins.map((l) => [...(l.linkedEmails ?? []), ...(EMAIL_RE.test(l.username?.trim() ?? '') ? [l.username] : [])]));
  const mobileSuggestions = rankValues(vaultLogins.map((l) => l.phones ?? []));
  const [files, setFiles] = useState<StoredFile[]>(doc?.files ?? []);
  const [remind, setRemind] = useState(doc?.remind ?? true);
  const [favorite, setFavorite] = useState(!!doc?.favorite);
  const [viewing, setViewing] = useState<StoredFile | null>(null);
  const [tried, setTried] = useState(false);
  const guardedBack = useDirtyGuard(useIsDirty({ kind, title, holder, number, issuer, issueDate, expiryDate, notes, linkedEmail, linkedMobile, files, remind, favorite }), () => {
    files.filter((f) => !f.data && !doc?.files.some((x) => x.id === f.id)).forEach((f) => void deleteFile(f.id));
    onClose();
  });
  const meta = DOC_KINDS[kind];
  const dateError = issueDate && expiryDate && expiryDate < issueDate ? 'Expiry date is before the issue date.' : '';

  const rule = KIND_HINTS[kind];
  const numberHint = rule && number.trim() && !rule.test.test(number.replace(/[\s-]/g, '').toUpperCase()) ? rule.message : '';

  const remove = async () => {
    if (!doc) return;
    const ok = await confirmSheet({ title: 'Delete this document?', message: doc.files.length ? 'The document and its attached files will be removed.' : 'The document will be removed.', confirmLabel: 'Delete', danger: true });
    if (!ok) return;
    const undo = documentsStore.removeDeferred(doc.id);
    onClose();
    toastUndo('Document deleted', undo);
  };

  const keepVisible = (e: FocusEvent<HTMLDivElement>) => {
    const t = e.target;
    if (t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement) setTimeout(() => t.scrollIntoView({ block: 'center', behavior: 'smooth' }), 300);
  };

  const all = {
    number: number.trim() ? undefined : `${meta.numberLabel} is required`,
    title: kind === 'other' && !title.trim() ? 'Document name is required' : undefined,
    holder: holder.trim() ? undefined : 'Name is required',
  };
  const errs = tried ? all : ({} as Partial<typeof all>);
  const save = () => {
    setTried(true);
    if (Object.values(all).some(Boolean)) return scrollToFirstError();
    if (dateError) return;
    const t = title.trim() || `${meta.label}${holder.trim() ? ` — ${holder.trim()}` : ''}`;
    documentsStore.save({ ...(doc ?? {}), kind, title: t, holder: holder.trim(), number: number.trim().toUpperCase(), issuer: issuer.trim(), issueDate: issueDate || undefined, expiryDate: expiryDate || undefined, notes, linkedEmail: linkedEmail.trim() || undefined, linkedMobile: linkedMobile.trim() || undefined, files, remind, favorite });
    onClose();
  };

  return (
    <div className="relative mx-auto h-dvh max-w-[430px] overflow-hidden bg-canvas text-ink">
      <div className="pointer-events-none absolute -right-20 -top-28 size-80 rounded-full bg-mod-docs/15 opacity-80 blur-3xl" />
      <div className="pointer-events-none absolute -left-28 top-64 size-72 rounded-full bg-warn/20 opacity-70 blur-3xl" />

      <div onFocusCapture={keepVisible} className="relative h-full overflow-y-auto pb-32 [scrollbar-width:none]">
        <header className="grid grid-cols-[44px_1fr_44px] items-center gap-4 px-6 pt-6">
          <button onClick={guardedBack} aria-label="Back to Documents" className="flex size-11 items-center justify-center rounded-full border border-ink/10 bg-white shadow-sm">
            <ChevronLeft size={22} strokeWidth={2} />
          </button>
          <h1 className="text-center font-display text-title font-semibold tracking-[-0.8px]">{doc ? 'Edit document' : 'New document'}</h1>
          <button
            type="button"
            onClick={() => setFavorite((f) => !f)}
            aria-label={favorite ? 'Remove from favorites' : 'Add to favorites'}
            aria-pressed={favorite}
            className={`flex size-11 items-center justify-center rounded-full border transition-colors ${favorite ? 'border-warn/50 bg-warn/20 text-warn-text' : 'border-ink/10 bg-white text-ink'}`}
          >
            <Star size={20} strokeWidth={2} fill={favorite ? 'currentColor' : 'none'} />
          </button>
        </header>

        <div className="flex flex-col gap-4 px-6 pt-6">
          <Field label="Type">
            <div className="-mx-6 flex gap-2 overflow-x-auto px-6 py-1 [scrollbar-width:none]">
              {DOC_KIND_ORDER.map((k) => {
                const m = DOC_KINDS[k];
                const on = kind === k;
                return (
                  <button key={k} type="button" onClick={() => setKind(k)} aria-pressed={on} className="flex h-11 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors" style={on ? { background: m.fg, color: 'var(--color-surface)' } : { background: m.bg, color: m.fg }}>
                    <m.icon size={16} strokeWidth={2} />
                    {m.label}
                  </button>
                );
              })}
            </div>
          </Field>

          <Field label="Photos / PDF">
            <div className="rounded-xl border border-ink/5 bg-white p-4 shadow-card">
              <AttachmentPicker files={files} onChange={setFiles} onOpen={setViewing} />
              <p className="pt-3 text-xs text-ink/70">Add the front and back of the document.</p>
            </div>
          </Field>

          <Field label={meta.numberLabel} error={errs.number}>
            <Row icon={Hash} invalid={!!errs.number}>
              <input className={`${inputClass} font-mono uppercase`} value={number} onChange={(e) => setNumber(e.target.value)} placeholder={meta.placeholder} aria-label={meta.numberLabel} autoCapitalize="characters" autoCorrect="off" spellCheck={false} autoComplete="off" enterKeyHint="next" {...(kind === 'aadhaar' ? { inputMode: 'numeric' as const, maxLength: 14 } : {})} />
            </Row>
            {numberHint && <p className="text-xs text-ink/70">{numberHint}</p>}
          </Field>

          {kind === 'other' && (
            <Field label="Document name" error={errs.title}>
              <Row icon={Tag} invalid={!!errs.title}>
                <input className={inputClass} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Rental agreement" aria-label="Document name" autoCapitalize="sentences" enterKeyHint="next" />
              </Row>
            </Field>
          )}

          <Field label="Name on document" error={errs.holder}>
            <Row icon={User} invalid={!!errs.holder}>
              <input className={inputClass} value={holder} onChange={(e) => setHolder(e.target.value)} placeholder="Full name" aria-label="Name on document" autoCapitalize="words" enterKeyHint="next" />
            </Row>
          </Field>

          {kind !== 'other' && (
          <Field label="Title">
            <Row icon={Tag}>
              <input className={inputClass} value={title} onChange={(e) => setTitle(e.target.value)} placeholder={`Optional, defaults to "${meta.label}${holder ? ` — ${holder}` : ''}"`} aria-label="Title" autoCapitalize="sentences" enterKeyHint="next" />
            </Row>
          </Field>
          )}

          <Field label="Issued by">
            <Row icon={Building2}>
              <input className={inputClass} value={issuer} onChange={(e) => setIssuer(e.target.value)} placeholder={kind === 'insurance' ? 'e.g. HDFC Ergo' : 'e.g. RTO Bengaluru'} aria-label="Issued by" autoCapitalize="words" enterKeyHint="next" />
            </Row>
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Issue date">
              <Row icon={CalendarDays}>
                <input type="date" className={inputClass} value={issueDate} onChange={(e) => setIssueDate(e.target.value)} aria-label="Issue date" max={new Date().toLocaleDateString('en-CA')} />
              </Row>
            </Field>
            <Field label={kind === 'insurance' ? 'Renewal date' : 'Expiry date'}>
              <Row icon={CalendarCheck} invalid={!!dateError}>
                <input type="date" className={inputClass} value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)} aria-label="Expiry date" min={issueDate || undefined} />
              </Row>
            </Field>
          </div>

          {dateError && <p role="alert" className="-mt-2 text-xs font-semibold text-danger">{dateError}</p>}

          {expiryDate && (
            <button type="button" role="switch" aria-checked={remind} onClick={() => setRemind(!remind)} className="flex min-h-14 items-center gap-3 rounded-lg border border-ink/10 bg-white px-4 py-3 text-left shadow-sm">
              <Bell size={20} strokeWidth={2} className="shrink-0 text-ink/60" />
              <span className="grow">
                <span className="block text-sm font-semibold">Remind me before it expires</span>
                <span className="block text-xs text-ink/70">Reminders at 30 and 7 days before. Listed as expiring from 60 days.</span>
              </span>
              <span className={`flex h-7 w-12 shrink-0 items-center rounded-full p-0.5 transition-colors ${remind ? 'bg-ok' : 'bg-ink/20'}`}>
                <span className={`size-6 rounded-full bg-white transition-transform ${remind ? 'translate-x-5' : ''}`} />
              </span>
            </button>
          )}

          <Field label="Linked email">
            <Row icon={Mail}>
              <input type="email" className={inputClass} value={linkedEmail} onChange={(e) => setLinkedEmail(e.target.value)} placeholder="Email linked to this document" aria-label="Linked email" autoCapitalize="none" autoCorrect="off" spellCheck={false} enterKeyHint="next" />
            </Row>
            <Suggestions values={emailSuggestions} current={linkedEmail} onPick={setLinkedEmail} />
          </Field>

          <Field label="Linked mobile">
            <Row icon={Phone}>
              <input type="tel" className={inputClass} value={linkedMobile} onChange={(e) => setLinkedMobile(e.target.value)} placeholder="Mobile linked to this document" aria-label="Linked mobile" enterKeyHint="next" />
            </Row>
            <Suggestions values={mobileSuggestions} current={linkedMobile} onPick={setLinkedMobile} />
          </Field>

          <Field label="Notes">
            <div className="flex gap-3 rounded-lg border border-ink/10 bg-white px-4 py-4 shadow-sm focus-within:ring-2 focus-within:ring-mod-docs/30">
              <StickyNote size={20} strokeWidth={2} className="shrink-0 text-ink/60" />
              <textarea rows={3} className={`${inputClass} resize-none`} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Nominee, premium, address on file…" aria-label="Notes" autoCapitalize="sentences" />
            </div>
          </Field>
        </div>
      </div>

      <div className="absolute inset-x-0 bottom-0 flex gap-3 bg-gradient-to-t from-canvas via-canvas/90 to-transparent px-6 pb-[calc(24px+env(safe-area-inset-bottom))] pt-8 backdrop-blur-sm [mask-image:linear-gradient(to_top,black_80%,transparent)]">
        {doc && (
          <button onClick={() => void remove()} className="flex h-14 shrink-0 items-center justify-center gap-2 rounded-full bg-danger/15 px-6 text-sm font-semibold text-danger">
            <Trash2 size={18} strokeWidth={2} />
            Delete
          </button>
        )}
        <button onClick={save} disabled={!!dateError} className="h-14 grow disabled:opacity-50 rounded-full bg-ink text-sm font-semibold text-white shadow-card">
          {doc ? 'Save changes' : 'Save document'}
        </button>
      </div>

      {viewing && <AttachmentViewer file={viewing} onClose={() => setViewing(null)} />}
    </div>
  );
}
