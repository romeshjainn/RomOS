import { useState } from 'react';
import { useDirtyGuard, useIsDirty } from '@/app/useDirtyGuard';
import type { ReactNode } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { Bell, CalendarCheck, CalendarDays, ChevronLeft, Plus, Scale, StickyNote, Trash2, X } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Stars } from '../components/Stars';
import { confirmSheet, toastUndo } from '@/components/common/Feedback';
import { centerOnFocus, decisionsStore, newOption, todayISO, useDecisions } from '../data';
import type { DecisionOption } from '../types';
import { usePersistReady } from '@/services/persist';

const rowClass =
  'flex h-14 min-w-0 items-center gap-3 rounded-2xl border border-ink/10 bg-white px-4 shadow-sm focus-within:ring-2 focus-within:ring-accent-strong/30';
const inputClass = 'min-w-0 grow bg-transparent text-base outline-none placeholder:text-ink/60';
const areaClass = 'w-full resize-none rounded-2xl border border-ink/10 bg-white px-3 py-3 text-base outline-none focus:ring-2 focus:ring-accent-strong/30';

function Field({ label, error, children }: { label: string; error?: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-xs font-semibold text-ink/70">{label}</span>
      {children}
      {error && <span className="text-xs text-danger">{error}</span>}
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

function AddDecisionPageForm() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const decisions = useDecisions();
  const decision = id ? decisions.find((d) => d.id === id) : undefined;
  const [question, setQuestion] = useState(decision?.question ?? '');
  const [context, setContext] = useState(decision?.context ?? '');
  const [options, setOptions] = useState<DecisionOption[]>(decision?.options.length ? decision.options : [newOption(), newOption()]);
  const [chosenId, setChosenId] = useState(decision?.chosenId ?? '');
  const [reasoning, setReasoning] = useState(decision?.reasoning ?? '');
  const [decidedOn, setDecidedOn] = useState(decision?.decidedOn ?? '');
  const [reviewOn, setReviewOn] = useState(decision?.reviewOn ?? '');
  const [remind, setRemind] = useState(decision?.remind ?? true);
  const [touched, setTouched] = useState(false);

  const guardedBack = useDirtyGuard(useIsDirty({ question, context, options, chosenId, reasoning, decidedOn, reviewOn, remind }), () => navigate('/ideas?view=decisions'));
  if (id && !decision) return <Navigate to="/ideas?view=decisions" replace />;

  const update = (oid: string, patch: Partial<DecisionOption>) => setOptions(options.map((o) => (o.id === oid ? { ...o, ...patch } : o)));
  const back = () => navigate('/ideas?view=decisions');

  const removeOption = (oid: string) => {
    setOptions(options.filter((x) => x.id !== oid));
    if (chosenId === oid) setChosenId('');
  };

  const remove = async () => {
    if (!decision) return;
    const ok = await confirmSheet({ title: 'Delete this decision?', message: decision.question, confirmLabel: 'Delete', danger: true });
    if (!ok) return;
    const snapshot = decision;
    decisionsStore.remove(snapshot.id);
    back();
    toastUndo('Decision deleted', () => decisionsStore.restore(snapshot));
  };

  const save = () => {
    setTouched(true);
    if (!question.trim()) return;
    if (chosenId && reviewOn && reviewOn < (decidedOn || todayISO())) return;
    const opts = options.filter((o) => o.name.trim());
    const picked = opts.some((o) => o.id === chosenId);
    decisionsStore.save({
      ...(decision ?? { outcome: '' }),
      question: question.trim(),
      context,
      options: opts,
      chosenId: picked ? chosenId : undefined,
      reasoning,
      decidedOn: picked ? decidedOn || todayISO() : undefined,
      reviewOn: picked ? reviewOn || undefined : undefined,
      remind: picked && reviewOn ? remind : false,
    } as Parameters<typeof decisionsStore.save>[0]);
    back();
  };

  return (
    <div className="relative mx-auto h-dvh max-w-[430px] overflow-hidden bg-canvas text-ink">
      <div className="pointer-events-none absolute -right-20 -top-28 size-80 rounded-full bg-mod-ideas/15 opacity-80 blur-3xl" />
      <div className="pointer-events-none absolute -left-28 top-64 size-72 rounded-full bg-accent-soft opacity-80 blur-3xl" />

      <div onFocusCapture={centerOnFocus} className="relative h-full overflow-y-auto pb-[calc(128px+env(safe-area-inset-bottom))] [scrollbar-width:none]">
        <header className="grid grid-cols-[44px_1fr_44px] items-center gap-4 px-6 pt-6">
          <button onClick={guardedBack} aria-label="Back to Decisions" className="flex size-11 items-center justify-center rounded-full border border-ink/10 bg-white shadow-sm">
            <ChevronLeft size={22} strokeWidth={2} />
          </button>
          <h1 className="text-center font-display text-title font-semibold tracking-[-0.8px]">{decision ? 'Edit decision' : 'New decision'}</h1>
          <span aria-hidden="true" />
        </header>

        <div className="flex flex-col gap-4 px-6 pt-6">
          <Field label="Decision" error={touched && !question.trim() ? 'What are you deciding?' : undefined}>
            <Row icon={Scale} invalid={touched && !question.trim()}>
              <input className={inputClass} value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="e.g. Take the new job offer?" aria-label="Decision" autoFocus={!decision} enterKeyHint="next" autoCapitalize="sentences" />
            </Row>
          </Field>

          <Field label="Context">
            <div className="flex gap-3 rounded-2xl border border-ink/10 bg-white px-4 py-4 shadow-sm focus-within:ring-2 focus-within:ring-accent-strong/30">
              <StickyNote size={20} strokeWidth={2} className="shrink-0 text-ink/70" />
              <textarea rows={3} className={`${inputClass} resize-none`} value={context} onChange={(e) => setContext(e.target.value)} placeholder="What's at stake, constraints, deadline…" aria-label="Context" autoCapitalize="sentences" />
            </div>
          </Field>

          <Field label="Options">
            <div className="flex flex-col gap-3">
              {options.map((o, i) => (
                <div key={o.id} className="flex flex-col gap-2 rounded-[20px] border border-ink/5 bg-white p-3 shadow-card">
                  <div className="flex items-center gap-2">
                    <input className="h-12 min-w-0 grow rounded-2xl border border-ink/10 bg-canvas px-4 text-base font-semibold outline-none focus:ring-2 focus:ring-accent-strong/30" placeholder={`Option ${i + 1}`} value={o.name} onChange={(e) => update(o.id, { name: e.target.value })} aria-label={`Option ${i + 1}`} enterKeyHint="next" autoCapitalize="sentences" />
                    {options.length > 1 && (
                      <button type="button" aria-label="Remove option" onClick={() => removeOption(o.id)} className="flex size-11 shrink-0 items-center justify-center rounded-full text-ink/70"><X size={18} strokeWidth={2} /></button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 gap-2 min-[380px]:grid-cols-2">
                    <textarea rows={3} className={areaClass} placeholder="Pros (one per line)" value={o.pros} onChange={(e) => update(o.id, { pros: e.target.value })} aria-label={`Pros of option ${i + 1}`} />
                    <textarea rows={3} className={areaClass} placeholder="Cons (one per line)" value={o.cons} onChange={(e) => update(o.id, { cons: e.target.value })} aria-label={`Cons of option ${i + 1}`} />
                  </div>
                  <div className="flex items-center justify-between pl-1">
                    <span className="text-xs font-semibold text-ink/70">Score</span>
                    <Stars value={o.score ?? 0} onChange={(v) => update(o.id, { score: v || undefined })} size={22} />
                  </div>
                </div>
              ))}
              <button type="button" onClick={() => setOptions([...options, newOption()])} className="flex h-12 items-center justify-center gap-2 rounded-2xl bg-accent-soft text-sm font-semibold text-accent-strong">
                <Plus size={18} strokeWidth={2} /> Add option
              </button>
            </div>
          </Field>

          <Field label="Chosen option">
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => setChosenId('')} aria-pressed={!chosenId} className={`h-11 rounded-full px-4 text-sm font-semibold ${!chosenId ? 'bg-ink text-white' : 'border border-ink/10 bg-white text-ink'}`}>Not decided yet</button>
              {options.filter((o) => o.name.trim()).map((o) => (
                <button key={o.id} type="button" onClick={() => setChosenId(o.id)} aria-pressed={chosenId === o.id} className={`h-11 max-w-full truncate rounded-full px-4 text-sm font-semibold ${chosenId === o.id ? 'bg-ok-text text-white' : 'bg-ok/15 text-ok-text'}`}>{o.name}</button>
              ))}
            </div>
          </Field>

          {chosenId && (
            <>
              <Field label="Why this one">
                <div className="flex gap-3 rounded-2xl border border-ink/10 bg-white px-4 py-4 shadow-sm focus-within:ring-2 focus-within:ring-accent-strong/30">
                  <StickyNote size={20} strokeWidth={2} className="shrink-0 text-ink/70" />
                  <textarea rows={3} className={`${inputClass} resize-none`} value={reasoning} onChange={(e) => setReasoning(e.target.value)} placeholder="The reasoning you'll want to remember" aria-label="Why this one" autoCapitalize="sentences" />
                </div>
              </Field>
              <div className="grid grid-cols-1 gap-3 min-[380px]:grid-cols-2">
                <Field label="Decided on">
                  <Row icon={CalendarDays}>
                    <input type="date" className={inputClass} value={decidedOn || todayISO()} onChange={(e) => setDecidedOn(e.target.value)} aria-label="Decided on" />
                  </Row>
                </Field>
                <Field label="Review on">
                  <Row icon={CalendarCheck}>
                    <input type="date" className={inputClass} value={reviewOn} min={decidedOn || todayISO()} onChange={(e) => setReviewOn(e.target.value)} aria-label="Review on" />
                  </Row>
                </Field>
              </div>
              {reviewOn && reviewOn < (decidedOn || todayISO()) && <span className="text-xs text-danger">Review date can't be before the decided date</span>}
              {reviewOn && (
                <button type="button" role="switch" aria-checked={remind} onClick={() => setRemind(!remind)} className="flex min-h-14 items-center gap-3 rounded-2xl border border-ink/10 bg-white px-4 py-3 text-left shadow-sm">
                  <Bell size={20} strokeWidth={2} className="shrink-0 text-ink/70" />
                  <span className="grow">
                    <span className="block text-sm font-semibold">Remind me to review</span>
                    <span className="block text-xs text-ink/70">Check how it turned out</span>
                  </span>
                  <span className={`flex h-7 w-12 shrink-0 items-center rounded-full p-0.5 transition-colors ${remind ? 'bg-ok-text' : 'bg-ink/40'}`}>
                    <span className={`size-6 rounded-full bg-white transition-transform ${remind ? 'translate-x-5' : ''}`} />
                  </span>
                </button>
              )}
            </>
          )}
        </div>
      </div>

      <div className="absolute inset-x-0 bottom-0 flex gap-3 bg-gradient-to-t from-canvas via-canvas/85 to-transparent px-6 pb-[calc(24px+env(safe-area-inset-bottom))] pt-8 backdrop-blur-md">
        {decision && (
          <button onClick={remove} className="flex h-14 shrink-0 items-center justify-center gap-2 rounded-full bg-danger/15 px-6 text-sm font-semibold text-danger">
            <Trash2 size={18} strokeWidth={2} />
            Delete
          </button>
        )}
        <button onClick={save} className="h-14 grow rounded-full bg-ink text-sm font-semibold text-white shadow-[0_12px_32px_rgba(17,17,19,0.3),inset_0_1px_0_rgba(255,255,255,0.25)]">
          {decision ? 'Save changes' : 'Save decision'}
        </button>
      </div>
    </div>
  );
}

export default function AddDecisionPage() {
  const ready = usePersistReady();
  const { id } = useParams();
  if (id && !ready) return null;
  return <AddDecisionPageForm />;
}
