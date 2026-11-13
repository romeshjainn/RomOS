import { useState } from 'react';
import { useDirtyGuard, useIsDirty } from '@/app/useDirtyGuard';
import type { ReactNode } from 'react';
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { CalendarCheck, ChevronLeft, Hash, ListChecks, Plus, StickyNote, Target, Trash2, Type, X } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { toastUndo, confirmSheet } from '@/components/common/Feedback';
import { AREAS, AREA_ORDER, goalsStore, newStep, useGoals } from '../data';
import type { Goal, GoalArea } from '../types';
import { usePersistReady } from '@/services/persist';

const rowClass =
  'flex h-14 min-w-0 items-center gap-3 rounded-md border border-ink/10 bg-white px-4 shadow-sm focus-within:ring-2 focus-within:ring-accent-strong/30';
const inputClass = 'min-w-0 grow bg-transparent text-base outline-none placeholder:text-ink/60';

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

function AddGoalPageForm() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const [params] = useSearchParams();
  const goals = useGoals();
  const goal = id ? goals.find((g) => g.id === id) : undefined;
  const areaParam = params.get('area');
  const [title, setTitle] = useState(goal?.title ?? '');
  const [area, setArea] = useState<GoalArea>(goal?.area ?? (areaParam && areaParam in AREAS ? (areaParam as GoalArea) : 'personal'));
  const [why, setWhy] = useState(goal?.why ?? '');
  const [targetDate, setTargetDate] = useState(goal?.targetDate ?? '');
  const [mode, setMode] = useState<Goal['mode']>(goal?.mode ?? 'steps');
  const [target, setTarget] = useState(goal?.target ? String(goal.target) : '');
  const [current, setCurrent] = useState(goal?.current ? String(goal.current) : '');
  const [start, setStart] = useState(goal?.start !== undefined ? String(goal.start) : '');
  const [unit, setUnit] = useState(goal?.unit ?? '');
  const [steps, setSteps] = useState(goal?.steps ?? []);
  const [stepDraft, setStepDraft] = useState('');
  const [touched, setTouched] = useState(false);
  const [pastOk, setPastOk] = useState(false);

  const guardedBack = useDirtyGuard(useIsDirty({ title, area, why, targetDate, mode, target, current, start, unit, steps, stepDraft }), () => navigate('/goals'));
  if (id && !goal) return <Navigate to="/goals" replace />;

  const parseNum = (s: string) => parseFloat(!s.includes('.') && /^[^,]*,\d{1,2}$/.test(s) ? s.replace(',', '.') : s.replace(/,/g, ''));
  const targetNum = parseNum(target);
  const titleErr = touched && !title.trim() ? 'What is the goal?' : undefined;
  const targetErr = touched && mode === 'number' && !(targetNum > 0) ? 'Enter a target number' : undefined;

  const addStep = () => {
    if (!stepDraft.trim()) return;
    setSteps([...steps, newStep(stepDraft.trim())]);
    setStepDraft('');
  };

  const remove = async () => {
    if (!goal) return;
    const ok = await confirmSheet({ title: 'Delete this goal?', message: `"${goal.title}" and its progress history will be removed.`, confirmLabel: 'Delete', danger: true });
    if (!ok) return;
    const snapshot = goal;
    goalsStore.remove(goal.id);
    navigate('/goals');
    toastUndo('Goal deleted', () => goalsStore.restore(snapshot));
  };

  const save = () => {
    setTouched(true);
    if (!title.trim() || (mode === 'number' && !(targetNum > 0))) return;
    if (!goal && targetDate && targetDate < new Date().toLocaleDateString('en-CA') && !pastOk) {
      setPastOk(true);
      return;
    }
    const finalSteps = mode === 'steps' && stepDraft.trim() ? [...steps, newStep(stepDraft.trim())] : steps;
    const currentNum = parseNum(current);
    const startNum = parseNum(start);
    goalsStore.save({
      ...(goal ?? {}),
      status: goal?.status ?? 'active',
      title: title.trim(),
      area,
      why: why.trim(),
      targetDate: targetDate || undefined,
      mode,
      steps: finalSteps,
      target: targetNum > 0 ? targetNum : undefined,
      start: mode === 'number' && Number.isFinite(startNum) ? startNum : undefined,
      current: Number.isFinite(currentNum) ? currentNum : mode === 'number' ? (Number.isFinite(startNum) ? startNum : 0) : undefined,
      unit: unit.trim() || undefined,
    });
    navigate('/goals');
  };

  return (
    <div className="relative mx-auto h-dvh max-w-[430px] overflow-hidden bg-canvas text-ink">
      <div className="pointer-events-none absolute -right-20 -top-28 size-80 rounded-full bg-accent-soft opacity-80 blur-3xl" />
      <div className="pointer-events-none absolute -left-28 top-64 size-72 rounded-full bg-mod-goals/15 opacity-70 blur-3xl" />

      <div className="relative h-full overflow-y-auto pb-36 [scrollbar-width:none]">
        <header className="grid grid-cols-[44px_1fr_44px] items-center gap-4 px-6 pt-6">
          <button onClick={guardedBack} aria-label="Back to Goals" className="flex size-11 items-center justify-center rounded-full border border-ink/10 bg-white shadow-sm">
            <ChevronLeft size={22} strokeWidth={2} />
          </button>
          <h1 className="text-center font-display text-title font-semibold tracking-[-0.8px]">{goal ? 'Edit goal' : 'New goal'}</h1>
          <span aria-hidden="true" />
        </header>

        <div className="flex flex-col gap-4 px-6 pt-6" onFocusCapture={(e) => { const t = e.target as HTMLElement; setTimeout(() => t.scrollIntoView({ block: 'center', behavior: 'smooth' }), 300); }}>
          <Field label="Goal" error={titleErr}>
            <Row icon={Type} invalid={!!titleErr}>
              <input className={inputClass} enterKeyHint="next" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="What's the goal?" aria-label="Goal" autoFocus={!goal} />
            </Row>
          </Field>

          <Field label="Area">
            <div className="-mx-6 flex gap-2 overflow-x-auto px-6 py-1 [scrollbar-width:none]">
              {AREA_ORDER.map((a) => {
                const m = AREAS[a];
                const on = area === a;
                return (
                  <button key={a} type="button" onClick={() => setArea(a)} aria-pressed={on} className="flex h-11 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors" style={on ? { background: m.fg, color: 'var(--color-surface)' } : { background: m.bg, color: m.fg }}>
                    <m.icon size={16} strokeWidth={2} /> {m.label}
                  </button>
                );
              })}
            </div>
          </Field>

          <Field label="Why it matters">
            <div className="flex gap-3 rounded-md border border-ink/10 bg-white px-4 py-4 shadow-sm focus-within:ring-2 focus-within:ring-accent-strong/30">
              <StickyNote size={20} strokeWidth={2} className="shrink-0 text-ink/70" />
              <textarea rows={2} enterKeyHint="next" className={`${inputClass} resize-none`} value={why} onChange={(e) => setWhy(e.target.value)} placeholder="For when motivation dips" aria-label="Why it matters" />
            </div>
          </Field>

          <Field label="Target date" error={pastOk ? 'This date is in the past. Tap Create goal again to save anyway.' : undefined}>
            <Row icon={CalendarCheck}>
              <input type="date" className={inputClass} value={targetDate} onChange={(e) => { setTargetDate(e.target.value); setPastOk(false); }} aria-label="Target date" />
              {targetDate && <button type="button" onClick={() => setTargetDate('')} aria-label="Clear date" className="flex size-11 shrink-0 items-center justify-center text-ink/70"><X size={18} strokeWidth={2} /></button>}
            </Row>
          </Field>

          <Field label="Track progress by">
            <div className="grid grid-cols-2 gap-2 rounded-full bg-white p-1 shadow-[inset_0_0_0_1px_rgba(17,17,19,0.1)]">
              {([['steps', 'Steps', ListChecks], ['number', 'A number', Target]] as const).map(([k, label, Icon]) => (
                <button key={k} type="button" onClick={() => setMode(k)} aria-pressed={mode === k} className={`flex h-11 items-center justify-center gap-2 rounded-full text-sm font-semibold transition-colors ${mode === k ? 'bg-ink text-white' : 'text-ink/70'}`}>
                  <Icon size={16} strokeWidth={2} /> {label}
                </button>
              ))}
            </div>
          </Field>

          {mode === 'number' ? (
            <>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Target" error={targetErr}>
                  <Row icon={Hash} invalid={!!targetErr}><input className={inputClass} inputMode="decimal" enterKeyHint="next" autoComplete="off" value={target} onChange={(e) => setTarget(e.target.value)} placeholder="24" aria-label="Target" /></Row>
                </Field>
                <Field label="Done so far">
                  <Row icon={Hash}><input className={inputClass} inputMode="decimal" enterKeyHint="done" autoComplete="off" value={current} onChange={(e) => setCurrent(e.target.value)} placeholder="0" aria-label="Done so far" /></Row>
                </Field>
              </div>
              <Field label="Starting value (optional)">
                <Row icon={Hash}><input className={inputClass} inputMode="decimal" enterKeyHint="next" autoComplete="off" value={start} onChange={(e) => setStart(e.target.value)} placeholder="Above target to count down" aria-label="Starting value" /></Row>
              </Field>
              <Field label="Unit (optional)">
                <Row icon={Type}><input className={inputClass} enterKeyHint="next" value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="books, km, ₹…" aria-label="Unit" /></Row>
              </Field>
            </>
          ) : (
            <Field label="Steps">
              {steps.length > 0 && (
                <ul className="flex flex-col gap-2">
                  {steps.map((s) => (
                    <li key={s.id} className="flex h-12 items-center gap-2 rounded-md border border-ink/10 bg-white pl-4 pr-1 text-sm">
                      <span className={`min-w-0 grow truncate ${s.done ? 'text-ink/60 line-through' : ''}`}>{s.title}</span>
                      <button type="button" onClick={() => setSteps(steps.filter((x) => x.id !== s.id))} aria-label={`Remove ${s.title}`} className="flex size-11 shrink-0 items-center justify-center rounded-full text-ink/70"><X size={16} strokeWidth={2} /></button>
                    </li>
                  ))}
                </ul>
              )}
              <div className={rowClass}>
                <Plus size={20} strokeWidth={2} className="shrink-0 text-ink/70" />
                <input
                  className={inputClass}
                  enterKeyHint="enter"
                  value={stepDraft}
                  onChange={(e) => setStepDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addStep();
                    }
                  }}
                  placeholder="Add a step (Enter to add)"
                  aria-label="Add a step"
                />
              </div>
              <p className="text-xs text-ink/70">Progress fills as you tick steps off.</p>
            </Field>
          )}
        </div>
      </div>

      <div className="absolute inset-x-0 bottom-0 flex gap-3 bg-linear-to-t from-canvas via-canvas/90 to-transparent px-6 pb-[calc(24px+env(safe-area-inset-bottom))] pt-8 backdrop-blur-sm">
        {goal && (
          <button onClick={remove} className="flex h-14 shrink-0 items-center justify-center gap-2 rounded-full bg-danger/15 px-6 text-sm font-semibold text-danger">
            <Trash2 size={18} strokeWidth={2} />
            Delete
          </button>
        )}
        <button onClick={save} className="h-14 grow rounded-full bg-ink text-sm font-semibold text-white shadow-[0_12px_32px_rgba(17,17,19,0.3),inset_0_1px_0_rgba(255,255,255,0.25)]">
          {goal ? 'Save changes' : 'Create goal'}
        </button>
      </div>
    </div>
  );
}

export default function AddGoalPage() {
  const ready = usePersistReady();
  const { id } = useParams();
  if (id && !ready) return null;
  return <AddGoalPageForm />;
}
