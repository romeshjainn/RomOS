import { BellRing, Copy, MapPin, Pencil, Repeat, SkipForward, Trash2 } from 'lucide-react';
import { Sheet } from '@/components/common/Sheet';
import { confirmSheet, toast, toastUndo } from '@/components/common/Feedback';
import { openExternal } from '@/services/openExternal';
import { KINDS, eventsStore, ageOn, formatDate, fromISODate, occurrencesBetween, remindText, repeatLabel, timeLabel, toISODate, today, addDays } from '../data';
import type { CalEntry } from '../types';

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="border-t border-ink/10 py-3 first:border-t-0">
      <div className="text-xs text-ink/70">{label}</div>
      <div className="text-sm font-semibold">{children}</div>
    </div>
  );
}

export function EventSheet({ entry, date, onClose, onEdit }: { entry: CalEntry; date?: Date; onClose: () => void; onEdit: () => void }) {
  const k = KINDS[entry.kind];
  const nextOcc = occurrencesBetween(entry, today(), addDays(today(), 800))[0];
  const shown = date ?? nextOcc ?? fromISODate(entry.date);
  const recurring = entry.repeat !== 'none';
  const age = ageOn(entry, shown);
  const secondary = 'flex h-11 grow items-center justify-center gap-2 rounded-full border border-ink/10 bg-white text-sm font-semibold';

  const remove = async () => {
    const ok = await confirmSheet({ title: recurring ? 'Delete all occurrences?' : 'Delete this entry?', message: `“${entry.title}” will be removed.`, confirmLabel: recurring ? 'Delete all' : 'Delete', danger: true });
    if (!ok) return;
    const copy = entry;
    eventsStore.remove(entry.id);
    onClose();
    toastUndo('Entry deleted', () => eventsStore.restore(copy));
  };

  const skip = () => {
    const before = entry;
    eventsStore.save({ ...entry, exceptions: [...(entry.exceptions ?? []), toISODate(shown)] });
    onClose();
    toastUndo('Occurrence skipped', () => eventsStore.save(before));
  };

  const duplicate = () => {
    const { id: _id, exceptions: _ex, ...rest } = entry;
    eventsStore.save({ ...rest, title: `${entry.title} (copy)` });
    onClose();
    toast('Duplicated');
  };

  return (
    <Sheet
      title={entry.kind === 'birthday' && age ? `${entry.title} turns ${age}` : entry.title}
      label={k.label}
      onClose={onClose}
      footer={
        <>
          <button onClick={remove} className="flex h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-danger/15 px-5 text-sm font-semibold text-danger">
            <Trash2 size={17} strokeWidth={2} /> {recurring ? 'Delete all' : 'Delete'}
          </button>
          <button onClick={onEdit} className="flex h-12 grow items-center justify-center gap-2 rounded-full bg-ink text-sm font-semibold text-white">
            <Pencil size={17} strokeWidth={2} /> Edit
          </button>
        </>
      }
    >
      <div className="flex items-center gap-3 rounded-[20px] p-4" style={{ background: k.bg, color: k.fg }}>
        <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-white/70">
          <k.icon size={24} strokeWidth={2} />
        </span>
        <div className="min-w-0 grow">
          <div className="text-xs opacity-80">{date ? 'Date' : nextOcc ? 'Next' : 'Date'}</div>
          <div className="text-base font-semibold">{formatDate(shown, { weekday: true, year: true })}</div>
          <div className="text-sm opacity-80">{timeLabel(entry)}</div>
        </div>
      </div>

      <div className="mt-4 rounded-[20px] border border-ink/5 px-4">
        <Row label="Repeats">
          <span className="inline-flex items-center gap-1.5"><Repeat size={14} strokeWidth={2} /> {repeatLabel(entry)}</span>
        </Row>
        <Row label="Reminder">
          <span className="inline-flex items-center gap-1.5"><BellRing size={14} strokeWidth={2} /> {remindText(entry.remind, !entry.time)}</span>
        </Row>
        {entry.location && (
          <Row label="Location">
            <span className="flex items-center justify-between gap-3">
              <span className="inline-flex min-w-0 items-center gap-1.5"><MapPin size={14} strokeWidth={2} className="shrink-0" /> <span className="break-words">{entry.location}</span></span>
              <button onClick={() => openExternal(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(entry.location!)}`)} className="flex h-11 shrink-0 items-center rounded-full bg-ink/5 px-4 text-sm font-semibold">Map</button>
            </span>
          </Row>
        )}
        {entry.kind === 'birthday' && !entry.noYear && <Row label="Born">{formatDate(fromISODate(entry.date), { year: true })}</Row>}
        {entry.notes && <Row label="Notes"><span className="whitespace-pre-wrap font-normal">{entry.notes}</span></Row>}
      </div>

      <div className="mt-4 flex gap-2">
        <button onClick={duplicate} className={secondary}><Copy size={16} strokeWidth={2} /> Duplicate</button>
        {recurring && <button onClick={skip} className={secondary}><SkipForward size={16} strokeWidth={2} /> Skip this one</button>}
      </div>
    </Sheet>
  );
}
