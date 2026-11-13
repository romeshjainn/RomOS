import { useState } from 'react';
import { useDirtyGuard, useIsDirty } from '@/app/useDirtyGuard';
import type { ReactNode } from 'react';
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Bell, CalendarDays, ChevronLeft, Clock, MapPin, Minus, Plus, StickyNote, Trash2, Type, X } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { KINDS, KIND_ORDER, calView, eventsStore, fromISODate, repeatUnit, startOfMonth, toISODate, today, useEvents } from '../data';
import { confirmSheet, toastUndo } from '@/components/common/Feedback';
import { CAL_REPEATS, REMINDS } from '../types';
import type { CalRepeat, EntryKind, Remind } from '../types';
import { usePersistReady } from '@/services/persist';

const rowClass =
  'flex h-14 min-w-0 items-center gap-3 rounded-2xl border border-ink/10 bg-white px-4 shadow-sm focus-within:ring-2 focus-within:ring-accent-strong/30';
const inputClass = 'min-w-0 grow bg-transparent text-base outline-none placeholder:text-ink/60';

function Field({ label, error, hint, children }: { label: string; error?: string; hint?: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-xs font-semibold text-ink/70">{label}</span>
      {children}
      {error ? <span className="text-xs text-danger">{error}</span> : hint && <span className="text-xs text-ink/70">{hint}</span>}
    </div>
  );
}

function Row({ icon: Icon, children, invalid = false }: { icon: LucideIcon; children: ReactNode; invalid?: boolean }) {
  return (
    <div className={`${rowClass}${invalid ? ' border-danger!' : ''}`}>
      <Icon size={20} strokeWidth={2} className="shrink-0 text-ink/70" />
      {children}
    </div>
  );
}

function Pills<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { id: T; label: string }[] }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button key={o.id} type="button" onClick={() => onChange(o.id)} aria-pressed={value === o.id} className={`h-11 rounded-full px-4 text-sm font-semibold transition-colors ${value === o.id ? 'bg-ink text-white' : 'border border-ink/10 bg-white text-ink'}`}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

function AddEventPageForm() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const [params] = useSearchParams();
  const entries = useEvents();
  const entry = id ? entries.find((e) => e.id === id) : undefined;

  const pk = params.get('kind');
  const initialKind: EntryKind = entry?.kind ?? (pk && pk in KINDS ? (pk as EntryKind) : 'event');
  const [kind, setKind] = useState<EntryKind>(initialKind);
  const [title, setTitle] = useState(entry?.title ?? '');
  const [date, setDate] = useState(entry?.date ?? params.get('date') ?? toISODate(today()));
  const [allDay, setAllDay] = useState(entry ? !entry.time : initialKind !== 'event');
  const [time, setTime] = useState(entry?.time ?? '09:00');
  const [repeat, setRepeat] = useState<CalRepeat>(entry?.repeat ?? KINDS[initialKind].repeat);
  const [remind, setRemind] = useState<Remind>(entry?.remind ?? KINDS[initialKind].remind);
  const [noYear, setNoYear] = useState(entry?.noYear ?? false);
  const [notes, setNotes] = useState(entry?.notes ?? '');
  const [endTime, setEndTime] = useState(entry?.endTime ?? '');
  const [location, setLocation] = useState(entry?.location ?? '');
  const [interval, setInterval_] = useState(entry?.interval ?? 1);
  const [until, setUntil] = useState(entry?.until ?? '');
  const [touched, setTouched] = useState(false);

  const guardedBack = useDirtyGuard(useIsDirty({ kind, title, date, allDay, time, repeat, remind, noYear, notes, endTime, location, interval, until }), () => navigate('/events'));
  if (id && !entry) return <Navigate to="/events" replace />;

  const birthday = kind === 'birthday';
  const meta = KINDS[kind];

  const changeKind = (k: EntryKind) => {
    setKind(k);
    if (!entry) {
      setRepeat(KINDS[k].repeat);
      setRemind(KINDS[k].remind);
      setAllDay(k !== 'event');
    }
  };

  const titleError = title.trim() ? undefined : birthday ? 'Whose birthday is it?' : 'Give it a title';
  const maxDate = birthday ? toISODate(today()) : '2100-12-31';
  const dateError = !date ? 'Pick a date' : date < '1900-01-01' || date > maxDate ? (birthday ? 'Birth date must be in the past' : 'Pick a date between 1900 and 2100') : undefined;
  const timeError = !birthday && !allDay && !time ? 'Pick a time' : !birthday && !allDay && endTime && endTime <= time ? 'End must be after the start' : undefined;
  const untilError = !birthday && repeat !== 'none' && until && (until < date || until > '2100-12-31') ? 'Must be on or after the start date' : undefined;

  const save = () => {
    setTouched(true);
    if (titleError || dateError || timeError || untilError) return;
    const recurs = !birthday && repeat !== 'none';
    eventsStore.save({
      ...(entry ?? {}),
      kind,
      title: title.trim(),
      date,
      time: !birthday && !allDay ? time : undefined,
      repeat: birthday ? 'yearly' : repeat,
      remind,
      notes: notes.trim(),
      noYear: birthday ? noYear : undefined,
      endTime: !birthday && !allDay && endTime ? endTime : undefined,
      location: location.trim() || undefined,
      interval: recurs && interval > 1 ? interval : undefined,
      until: recurs && until ? until : undefined,
    });
    calView.selected = fromISODate(date);
    calView.month = startOfMonth(calView.selected);
    navigate('/events');
  };

  const toggle = (on: boolean, set: (v: boolean) => void, label: string, hint?: string) => (
    <button type="button" role="switch" aria-checked={on} onClick={() => set(!on)} className="flex min-h-14 items-center gap-3 rounded-2xl border border-ink/10 bg-white px-4 py-3 text-left shadow-sm">
      <span className="grow">
        <span className="block text-sm font-semibold">{label}</span>
        {hint && <span className="block text-xs text-ink/70">{hint}</span>}
      </span>
      <span className={`flex h-7 w-12 shrink-0 items-center rounded-full p-0.5 transition-colors ${on ? 'bg-ok-text' : 'bg-ink/40'}`}>
        <span className={`size-6 rounded-full bg-white transition-transform ${on ? 'translate-x-5' : ''}`} />
      </span>
    </button>
  );

  return (
    <div className="relative mx-auto h-dvh max-w-[430px] overflow-hidden bg-canvas text-ink">
      <div className="pointer-events-none absolute -right-20 -top-28 size-80 rounded-full bg-mod-events/15 opacity-80 blur-3xl" />
      <div className="pointer-events-none absolute -left-28 top-64 size-72 rounded-full bg-mod-events/15 opacity-80 blur-3xl" />

      <div className="relative h-full overflow-y-auto pb-28 [scrollbar-width:none]">
        <header className="grid grid-cols-[44px_1fr_44px] items-center gap-4 px-6 pt-6">
          <button onClick={guardedBack} aria-label="Back to Calendar" className="flex size-11 items-center justify-center rounded-full border border-ink/10 bg-white shadow-sm">
            <ChevronLeft size={22} strokeWidth={2} />
          </button>
          <h1 className="text-center font-display text-title font-semibold tracking-[-0.8px]">{entry ? `Edit ${meta.label.toLowerCase()}` : `New ${meta.label.toLowerCase()}`}</h1>
          <span aria-hidden="true" />
        </header>

        <div className="flex flex-col gap-4 px-6 pt-6" onFocus={(e) => { const t = e.target as HTMLElement; if (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA') setTimeout(() => t.scrollIntoView({ block: 'center', behavior: 'smooth' }), 300); }}>
          {!entry && (
            <Field label="Type">
              <div className="-mx-6 flex gap-2 overflow-x-auto px-6 py-1 [scrollbar-width:none]">
                {KIND_ORDER.map((k) => {
                  const m = KINDS[k];
                  const on = kind === k;
                  return (
                    <button key={k} type="button" onClick={() => changeKind(k)} aria-pressed={on} className="flex h-11 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors" style={on ? { background: m.fg, color: '#FFFFFF' } : { background: m.bg, color: m.fg }}>
                      <m.icon size={16} strokeWidth={2} />
                      {m.short}
                    </button>
                  );
                })}
              </div>
            </Field>
          )}

          <Field label={birthday ? 'Name' : 'Title'} error={touched ? titleError : undefined}>
            <Row icon={Type} invalid={touched && !!titleError}>
              <input className={inputClass} value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} placeholder={meta.placeholder} aria-label="Title" enterKeyHint="next" autoCapitalize={birthday ? 'words' : 'sentences'} />
            </Row>
          </Field>

          <Field label={birthday ? 'Date of birth' : 'Date'} hint={birthday && !noYear ? 'The year is used to show their age' : undefined} error={touched ? dateError : undefined}>
            <Row icon={CalendarDays} invalid={touched && !!dateError}>
              <input type="date" className={inputClass} value={date} min="1900-01-01" max={maxDate} onChange={(e) => setDate(e.target.value)} aria-label="Date" />
            </Row>
          </Field>

          {birthday ? (
            toggle(noYear, setNoYear, "I don't know the year")
          ) : (
            <>
              {toggle(allDay, setAllDay, 'All day')}
              {!allDay && (
                <Field label="Time" error={touched ? timeError : undefined}>
                  <Row icon={Clock} invalid={touched && !!timeError}>
                    <input type="time" className={inputClass} value={time} onChange={(e) => setTime(e.target.value)} aria-label="Time" />
                  </Row>
                </Field>
              )}
              {!allDay && (
                <Field label="End time (optional)">
                  <Row icon={Clock}>
                    <input type="time" className={inputClass} value={endTime} onChange={(e) => setEndTime(e.target.value)} aria-label="End time" />
                    {endTime && <button type="button" onClick={() => setEndTime('')} aria-label="Clear end time" className="-mr-3 flex size-11 shrink-0 items-center justify-center text-ink/70"><X size={18} strokeWidth={2} /></button>}
                  </Row>
                </Field>
              )}
              <Field label="Repeat">
                <Pills value={repeat} onChange={setRepeat} options={CAL_REPEATS} />
              </Field>
              {repeat !== 'none' && (
                <>
                  <Field label="Every">
                    <div className="flex items-center gap-3">
                      <button type="button" aria-label="Decrease interval" disabled={interval <= 1} onClick={() => setInterval_(Math.max(1, interval - 1))} className="flex size-11 items-center justify-center rounded-full border border-ink/10 bg-white disabled:opacity-40"><Minus size={18} strokeWidth={2} /></button>
                      <span className="min-w-24 text-center text-base font-semibold tabular-nums">{interval} {repeatUnit(repeat, interval)}</span>
                      <button type="button" aria-label="Increase interval" disabled={interval >= 99} onClick={() => setInterval_(Math.min(99, interval + 1))} className="flex size-11 items-center justify-center rounded-full border border-ink/10 bg-white disabled:opacity-40"><Plus size={18} strokeWidth={2} /></button>
                    </div>
                  </Field>
                  <Field label="Ends (optional)" hint={until ? undefined : 'Repeats forever'} error={touched ? untilError : undefined}>
                    <Row icon={CalendarDays} invalid={touched && !!untilError}>
                      <input type="date" className={inputClass} value={until} min={date || '1900-01-01'} max="2100-12-31" onChange={(e) => setUntil(e.target.value)} aria-label="Repeat until" />
                      {until && <button type="button" onClick={() => setUntil('')} aria-label="Clear end date" className="-mr-3 flex size-11 shrink-0 items-center justify-center text-ink/70"><X size={18} strokeWidth={2} /></button>}
                    </Row>
                  </Field>
                </>
              )}
            </>
          )}

          <Field label="Reminder" hint={remind === 'none' ? undefined : remind === 'day' ? (allDay || birthday ? 'Fires at 9:00 am on the day' : 'Fires at the start time') : `Fires at 9:00 am, ${remind === '1d' ? '1 day' : '1 week'} before, for all-day and timed events`}>
            <div className="flex items-start gap-3">
              <span className="mt-1.5 flex size-8 shrink-0 items-center justify-center text-ink/70"><Bell size={20} strokeWidth={2} /></span>
              <Pills value={remind} onChange={setRemind} options={REMINDS} />
            </div>
          </Field>

          <Field label="Location (optional)">
            <Row icon={MapPin}>
              <input className={inputClass} value={location} maxLength={120} onChange={(e) => setLocation(e.target.value)} placeholder="Address or place" aria-label="Location" enterKeyHint="done" autoCapitalize="words" />
            </Row>
          </Field>

          <Field label="Notes">
            <div className="flex gap-3 rounded-2xl border border-ink/10 bg-white px-4 py-4 shadow-sm focus-within:ring-2 focus-within:ring-accent-strong/30">
              <StickyNote size={20} strokeWidth={2} className="shrink-0 text-ink/70" />
              <textarea rows={3} className={`${inputClass} resize-none`} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={birthday ? 'Gift ideas, address…' : 'Location, details…'} aria-label="Notes" />
            </div>
          </Field>
        </div>
      </div>

      <div className="absolute inset-x-0 bottom-0 flex gap-3 px-6 pb-[calc(24px+env(safe-area-inset-bottom))] pt-8">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-gradient-to-t from-canvas via-canvas/85 to-transparent backdrop-blur-md [mask-image:linear-gradient(to_top,black_60%,transparent)]" />
        {entry && (
          <button
            onClick={async () => {
              const ok = await confirmSheet({ title: 'Delete this entry?', message: `“${entry.title}” will be removed.`, confirmLabel: 'Delete', danger: true });
              if (!ok) return;
              const copy = entry;
              eventsStore.remove(entry.id);
              toastUndo('Entry deleted', () => eventsStore.restore(copy));
              calView.selected = fromISODate(entry.date);
              calView.month = startOfMonth(calView.selected);
              navigate('/events');
            }}
            className="relative flex h-14 shrink-0 items-center justify-center gap-2 rounded-full bg-danger/15 px-6 text-sm font-semibold text-danger"
          >
            <Trash2 size={18} strokeWidth={2} />
            Delete
          </button>
        )}
        <button onClick={save} className="relative h-14 grow rounded-full bg-ink text-sm font-semibold text-white shadow-[0_12px_32px_rgba(17,17,19,0.3),inset_0_1px_0_rgba(255,255,255,0.25)]">
          {entry ? 'Save changes' : `Add ${meta.label.toLowerCase()}`}
        </button>
      </div>
    </div>
  );
}

export default function AddEventPage() {
  const ready = usePersistReady();
  const { id } = useParams();
  if (id && !ready) return null;
  return <AddEventPageForm />;
}
