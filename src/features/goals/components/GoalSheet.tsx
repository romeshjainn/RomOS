import { useState } from 'react';
import { ArrowDown, ArrowUp, Check, Minus, Pause, Pencil, Play, Plus, Trophy, X } from 'lucide-react';
import { Sheet } from '@/components/common/Sheet';
import { toastUndo } from '@/components/common/Feedback';
import { AREAS, appendLog, daysLeft, dueLabel, formatDate, goalsStore, newStep, pace, paceTone, progress, progressText } from '../data';
import type { Goal } from '../types';
import { centerOnFocus } from '../utils/focus';
import { GoalReached } from './GoalReached';
import { ProgressHistory } from './ProgressHistory';
import { ProgressRing } from './ProgressRing';

export function GoalSheet({ goal, onClose, onEdit }: { goal: Goal; onClose: () => void; onEdit: () => void }) {
  const area = AREAS[goal.area];
  const left = daysLeft(goal);
  const pc = pace(goal);
  const [step, setStep] = useState('1');
  const [note, setNote] = useState('');
  const [draft, setDraft] = useState('');
  const [editing, setEditing] = useState(false);
  const [celebrate, setCelebrate] = useState(false);

  const commit = (next: Goal) => {
    const was = goal.status === 'achieved';
    goalsStore.save(next);
    if (!was && goalsStore.getSnapshot().find((g) => g.id === goal.id)?.status === 'achieved') setCelebrate(true);
  };
  const bump = (dir: 1 | -1) => {
    const amount = Math.abs(parseFloat(/^[^.]*,\d{1,2}$/.test(step) && step.split(',').length === 2 ? step.replace(',', '.') : step.replace(/,/g, ''))) || 1;
    const current = Math.max(0, Math.round(((goal.current ?? goal.start ?? 0) + dir * amount) * 1000) / 1000);
    commit(appendLog({ ...goal, current }, current, note));
    setNote('');
  };
  const toggleStep = (id: string) => {
    const steps = goal.steps.map((s) => (s.id === id ? { ...s, done: !s.done } : s));
    commit(appendLog({ ...goal, steps }, steps.filter((s) => s.done).length));
  };
  const addStep = () => {
    if (!draft.trim()) return;
    goalsStore.save({ ...goal, steps: [...goal.steps, newStep(draft.trim())] });
    setDraft('');
  };
  const renameStep = (id: string, title: string) => {
    const t = title.trim();
    if (!t || goal.steps.find((s) => s.id === id)?.title === t) return;
    goalsStore.save({ ...goal, steps: goal.steps.map((s) => (s.id === id ? { ...s, title: t } : s)) });
  };
  const moveStep = (i: number, d: -1 | 1) => {
    const steps = [...goal.steps];
    [steps[i], steps[i + d]] = [steps[i + d], steps[i]];
    goalsStore.save({ ...goal, steps });
  };
  const removeStep = (id: string) => goalsStore.save({ ...goal, steps: goal.steps.filter((s) => s.id !== id) });
  const setStatus = (status: Goal['status'], msg: string) => {
    const prev = goal;
    goalsStore.setStatus(goal.id, status);
    if (status === 'achieved') setCelebrate(true);
    toastUndo(msg, () => goalsStore.restore(prev));
  };

  return (
    <>
      <Sheet
        title={goal.title}
        label={area.label}
        onClose={onClose}
        footer={
          <button onClick={onEdit} className="flex h-12 grow items-center justify-center gap-2 rounded-full bg-ink text-sm font-semibold text-white">
            <Pencil size={17} strokeWidth={2} /> Edit goal
          </button>
        }
      >
        <div className="flex items-center gap-4 rounded-[20px] bg-canvas p-4">
          <ProgressRing value={progress(goal)} size={96} stroke={10} color={area.fg}>
            {goal.status === 'achieved' ? <Trophy size={30} strokeWidth={2} /> : undefined}
          </ProgressRing>
          <div className="min-w-0 grow">
            <div className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: area.fg }}>
              <area.icon size={14} strokeWidth={2} /> {area.label}
            </div>
            <div className="font-display text-lg font-semibold leading-6">{progressText(goal)}</div>
            {goal.targetDate && (
              <div className={`text-xs ${left !== undefined && left < 0 && goal.status !== 'achieved' ? 'text-danger' : 'text-ink/70'}`}>
                Target {formatDate(goal.targetDate)}{left !== undefined && goal.status !== 'achieved' ? ` · ${dueLabel(left)}` : ''}
              </div>
            )}
            {pc && (
              <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${paceTone(pc.state)}`}>{pc.label}</span>
                {pc.needs && <span className="text-xs text-ink/70">{pc.needs}</span>}
              </div>
            )}
            <span className={`mt-1.5 inline-block rounded-full px-2.5 py-1 text-xs font-semibold ${goal.status === 'achieved' ? 'bg-ok/15 text-ok-text' : goal.status === 'paused' ? 'bg-elevated text-muted' : 'bg-warn/15 text-warn-text'}`}>
              {goal.status === 'achieved' ? 'Achieved' : goal.status === 'paused' ? 'Paused' : 'In progress'}
            </span>
          </div>
        </div>

        {goal.why && <p className="mt-4 rounded-md border-l-4 bg-white px-4 py-3 text-sm italic text-ink/80" style={{ borderColor: 'var(--color-mod-goals)' }}>{goal.why}</p>}

        {goal.mode === 'number' ? (
          <div className="flex flex-col items-center gap-3 pt-5">
            <div className="flex items-center justify-center gap-3">
              <button onClick={() => bump(-1)} aria-label="Decrease" className="flex size-12 items-center justify-center rounded-full bg-canvas"><Minus size={20} strokeWidth={2} /></button>
              <input inputMode="decimal" enterKeyHint="done" autoComplete="off" value={step} onChange={(e) => setStep(e.target.value)} onFocus={centerOnFocus} aria-label="Step" className="h-12 w-24 rounded-md border border-ink/10 bg-white text-center text-base font-semibold outline-none" />
              <button onClick={() => bump(1)} aria-label="Increase" className="flex size-12 items-center justify-center rounded-full bg-ink text-white"><Plus size={20} strokeWidth={2} /></button>
            </div>
            <input enterKeyHint="done" autoComplete="off" value={note} onChange={(e) => setNote(e.target.value)} onFocus={centerOnFocus} placeholder="Add a note (optional)" aria-label="Progress note" className="h-12 w-full rounded-md border border-ink/10 bg-white px-4 text-base outline-none placeholder:text-ink/60" />
          </div>
        ) : (
          <div className="pt-4">
            {goal.steps.length === 0 && <p className="pb-2 text-sm text-ink/70">No steps yet. Break this goal into steps below.</p>}
            {goal.steps.length > 0 && (
              <div className="rounded-[20px] border border-ink/5 px-4">
                {goal.steps.map((s, i) => (
                  <div key={s.id} className={`flex min-h-12 items-center gap-1 ${i > 0 ? 'border-t border-ink/10' : ''}`}>
                    {editing ? (
                      <>
                        <input key={s.title} defaultValue={s.title} onBlur={(e) => renameStep(s.id, e.target.value)} onFocus={centerOnFocus} aria-label="Step name" className="h-11 min-w-0 grow bg-transparent text-base outline-none" />
                        <button disabled={i === 0} onClick={() => moveStep(i, -1)} aria-label="Move up" className="flex size-11 shrink-0 items-center justify-center rounded-full text-ink/70 disabled:opacity-30"><ArrowUp size={16} strokeWidth={2} /></button>
                        <button disabled={i === goal.steps.length - 1} onClick={() => moveStep(i, 1)} aria-label="Move down" className="flex size-11 shrink-0 items-center justify-center rounded-full text-ink/70 disabled:opacity-30"><ArrowDown size={16} strokeWidth={2} /></button>
                        <button onClick={() => removeStep(s.id)} aria-label={`Remove ${s.title}`} className="flex size-11 shrink-0 items-center justify-center rounded-full text-danger"><X size={16} strokeWidth={2} /></button>
                      </>
                    ) : (
                      <button role="checkbox" aria-checked={s.done} onClick={() => toggleStep(s.id)} className="flex min-h-12 min-w-0 grow items-center gap-3 py-2 text-left">
                        <span className={`flex size-6 shrink-0 items-center justify-center rounded-full border-2 ${s.done ? 'border-ok-text bg-ok-text text-white' : 'border-ink/25'}`}>
                          {s.done && <Check size={14} strokeWidth={3} />}
                        </span>
                        <span className={`text-sm ${s.done ? 'text-ink/60 line-through' : 'font-semibold'}`}>{s.title}</span>
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
            <form className="flex items-center gap-2 pt-3" onSubmit={(e) => { e.preventDefault(); addStep(); }}>
              <div className="flex h-12 min-w-0 grow items-center gap-3 rounded-md border border-ink/10 bg-white px-4">
                <Plus size={18} strokeWidth={2} className="shrink-0 text-ink/70" />
                <input enterKeyHint="done" value={draft} onChange={(e) => setDraft(e.target.value)} onFocus={centerOnFocus} placeholder="Add a step" aria-label="New step" className="min-w-0 grow bg-transparent text-base outline-none placeholder:text-ink/60" />
              </div>
              {draft.trim() && <button type="submit" className="h-12 rounded-full bg-canvas px-4 text-sm font-semibold">Add</button>}
            </form>
            {goal.steps.length > 0 && <button onClick={() => setEditing(!editing)} className="mt-1 h-11 rounded-full px-3 text-sm font-semibold text-accent-strong">{editing ? 'Done editing' : 'Edit steps'}</button>}
          </div>
        )}

        <ProgressHistory goal={goal} color={area.fg} />

        <div className="flex gap-3 pt-5">
          {goal.status === 'active' ? (
            <>
              <button onClick={() => setStatus('paused', 'Goal paused')} className="flex h-11 grow items-center justify-center gap-2 rounded-full bg-canvas text-sm font-semibold"><Pause size={16} strokeWidth={2} /> Pause</button>
              <button onClick={() => setStatus('achieved', 'Marked achieved')} className="flex h-11 grow items-center justify-center gap-2 rounded-full bg-ok/15 text-sm font-semibold text-ok-text"><Trophy size={16} strokeWidth={2} /> Achieved</button>
            </>
          ) : (
            <button onClick={() => setStatus('active', 'Goal resumed')} className="flex h-11 grow items-center justify-center gap-2 rounded-full bg-canvas text-sm font-semibold"><Play size={16} strokeWidth={2} /> Resume</button>
          )}
        </div>
      </Sheet>
      {celebrate && <GoalReached goal={goal} onClose={() => setCelebrate(false)} />}
    </>
  );
}
