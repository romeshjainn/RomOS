import { useRef, useState } from 'react';
import { confirmSheet, toastUndo } from '@/components/common/Feedback';
import { useDirtyGuard, useIsDirty } from '@/app/useDirtyGuard';
import type { ReactNode } from 'react';
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Check, ChevronLeft, Plus, StickyNote, Trash2, Type, X } from 'lucide-react';
import { formatTime, isoIn, relativeDay, tasksStore, useProjects, useTasks } from '../data';
import { PRIORITIES, REPEATS } from '../types';
import type { Priority, Repeat, Subtask } from '../types';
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

function Pills<T extends string | number>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { id: T; label: string; color?: string }[] }) {
  return (
    <div className="flex gap-2 overflow-x-auto py-1 [scrollbar-width:none]">
      {options.map((o) => {
        const on = o.id === value;
        return (
          <button key={String(o.id)} type="button" onClick={() => onChange(o.id)} aria-pressed={on} className={`flex h-11 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors ${on ? 'bg-ink text-white' : 'border border-ink/10 bg-white text-ink'}`}>
            {o.color && <i className="size-2.5 rounded-full" style={{ background: o.color }} />}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

function AddTaskPageForm() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const [params] = useSearchParams();
  const tasks = useTasks();
  const projects = useProjects();
  const task = id ? tasks.find((t) => t.id === id) : undefined;

  const [title, setTitle] = useState(task?.title ?? '');
  const [notes, setNotes] = useState(task?.notes ?? '');
  const [projectId, setProjectId] = useState(task?.projectId ?? params.get('project') ?? '');
  const [priority, setPriority] = useState<Priority>(task?.priority ?? 0);
  const [due, setDue] = useState(task?.due ?? '');
  const [time, setTime] = useState(task?.time ?? '');
  const [repeat, setRepeat] = useState<Repeat>(task?.repeat ?? 'none');
  const [touched, setTouched] = useState(false);
  const [subtasks, setSubtasks] = useState<Subtask[]>(task?.subtasks ?? []);
  const [newSub, setNewSub] = useState('');
  const dateRef = useRef<HTMLInputElement>(null);

  const guardedBack = useDirtyGuard(useIsDirty({ title, notes, projectId, priority, due, time, repeat, subtasks, newSub }), () => navigate(projectId && params.get('project') ? `/tasks?project=${projectId}` : '/tasks'));
  if (id && !task) return <Navigate to="/tasks" replace />;

  const quick = [
    { id: isoIn(0), label: 'Today' },
    { id: isoIn(1), label: 'Tomorrow' },
    { id: isoIn(7), label: 'Next week' },
    { id: '', label: 'No date' },
  ];
  const isCustom = !!due && !quick.some((q) => q.id === due);
  const dateOptions = [...quick, { id: '__custom', label: isCustom ? relativeDay(due) : 'Pick date' }];
  const back = () => navigate(projectId && params.get('project') ? `/tasks?project=${projectId}` : '/tasks');

  const addSub = () => {
    const t = newSub.trim();
    if (!t) return;
    setSubtasks((s) => [...s, { id: crypto.randomUUID(), title: t, done: false }]);
    setNewSub('');
  };

  const remove = async () => {
    if (!task) return;
    const ok = await confirmSheet({ title: 'Delete this task?', message: `"${task.title}" will be removed.`, confirmLabel: 'Delete task', danger: true });
    if (!ok) return;
    const snapshot = task;
    tasksStore.removeTask(snapshot.id);
    toastUndo('Task deleted', () => tasksStore.restoreTask(snapshot));
    back();
  };

  const save = () => {
    setTouched(true);
    if (!title.trim()) return;
    const pending = newSub.trim();
    const subs = pending ? [...subtasks, { id: crypto.randomUUID(), title: pending, done: false }] : subtasks;
    tasksStore.saveTask({
      ...(task ?? { done: false, completions: [] }),
      title: title.trim(),
      notes,
      projectId: projectId || undefined,
      priority,
      due: due || undefined,
      time: due && time ? time : undefined,
      repeat: due ? repeat : 'none',
      subtasks: subs.length ? subs : undefined,
    });
    back();
  };

  return (
    <div className="relative mx-auto h-dvh max-w-[430px] overflow-hidden bg-canvas text-ink">
      <div className="pointer-events-none absolute -right-20 -top-28 size-80 rounded-full bg-mod-tasks/15 opacity-80 blur-3xl" />
      <div className="pointer-events-none absolute -left-28 top-64 size-72 rounded-full bg-accent-soft opacity-70 blur-3xl" />

      <div
        onFocus={(e) => {
          const el = e.target;
          if (el.matches('input, textarea')) setTimeout(() => el.scrollIntoView({ block: 'center', behavior: 'smooth' }), 300);
        }}
        className={`relative h-full overflow-y-auto ${task ? 'pb-[calc(168px+env(safe-area-inset-bottom))]' : 'pb-[calc(112px+env(safe-area-inset-bottom))]'} [scrollbar-width:none]`}
      >
        <header className="grid grid-cols-[44px_1fr_44px] items-center gap-4 px-6 pt-6">
          <button onClick={guardedBack} aria-label="Back to Tasks" className="flex size-11 items-center justify-center rounded-full border border-ink/10 bg-white shadow-sm">
            <ChevronLeft size={22} strokeWidth={2} />
          </button>
          <h1 className="text-center font-display text-title font-semibold tracking-[-0.8px]">{task ? 'Edit task' : 'New task'}</h1>
          <span aria-hidden="true" />
        </header>

        <div className="flex flex-col gap-4 px-6 pt-6">
          <Field label="Task" error={touched && !title.trim() ? 'Give the task a title' : undefined}>
            <div className={`${rowClass}${touched && !title.trim() ? ' border-danger!' : ''}`}>
              <Type size={20} strokeWidth={2} className="shrink-0 text-ink/70" />
              <input className={inputClass} value={title} onChange={(e) => setTitle(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && !e.nativeEvent.isComposing && save()} enterKeyHint="done" autoCapitalize="sentences" autoComplete="off" placeholder="What needs doing?" aria-label="Task" autoFocus={!task} />
            </div>
          </Field>

          <Field label="Details">
            <div className="flex gap-3 rounded-md border border-ink/10 bg-white px-4 py-4 shadow-sm focus-within:ring-2 focus-within:ring-accent-strong/30">
              <StickyNote size={20} strokeWidth={2} className="shrink-0 text-ink/70" />
              <textarea rows={3} autoCapitalize="sentences" autoComplete="off" className={`${inputClass} resize-none`} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Add details" aria-label="Details" />
            </div>
          </Field>

          <Field label="Subtasks">
            <div className="rounded-md border border-ink/10 bg-white px-2 shadow-sm">
              {subtasks.map((s) => (
                <div key={s.id} className="flex min-h-11 items-center gap-1 border-b border-ink/10">
                  <button type="button" role="checkbox" aria-checked={s.done} aria-label={`Toggle "${s.title}"`} onClick={() => setSubtasks((l) => l.map((x) => (x.id === s.id ? { ...x, done: !x.done } : x)))} className="flex size-11 shrink-0 items-center justify-center">
                    <span className={`flex size-5 items-center justify-center rounded-full border-2 ${s.done ? 'border-ok-text bg-ok-text text-white' : 'border-ink/30'}`}>{s.done && <Check size={12} strokeWidth={3} />}</span>
                  </button>
                  <input value={s.title} onChange={(e) => setSubtasks((l) => l.map((x) => (x.id === s.id ? { ...x, title: e.target.value } : x)))} autoCapitalize="sentences" autoComplete="off" aria-label="Subtask" className={`${inputClass} ${s.done ? 'text-ink/60 line-through' : ''}`} />
                  <button type="button" onClick={() => setSubtasks((l) => l.filter((x) => x.id !== s.id))} aria-label={`Remove "${s.title}"`} className="flex size-11 shrink-0 items-center justify-center text-ink/70">
                    <X size={18} strokeWidth={2} />
                  </button>
                </div>
              ))}
              <div className="flex min-h-12 items-center gap-1">
                <span className="flex size-11 shrink-0 items-center justify-center text-ink/70"><Plus size={18} strokeWidth={2} /></span>
                <input value={newSub} onChange={(e) => setNewSub(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); addSub(); } }} enterKeyHint="next" autoCapitalize="sentences" autoComplete="off" placeholder="Add a subtask" aria-label="Add a subtask" className={inputClass} />
              </div>
            </div>
          </Field>

          <Field label="Date">
            <Pills value={isCustom ? '__custom' : due} onChange={(v) => { if (v === '__custom') { const el = dateRef.current; if (el?.showPicker) { try { el.showPicker(); return; } catch { el.focus(); return; } } el?.focus(); } else setDue(v); }} options={dateOptions} />
            <div className="grid grid-cols-2 gap-3">
              <div className={rowClass}><input ref={dateRef} type="date" className={inputClass} value={due} onChange={(e) => setDue(e.target.value)} aria-label="Pick a date" /></div>
              <div className={`${rowClass} ${due ? '' : 'opacity-50'}`}><input type="time" className={inputClass} value={time} disabled={!due} onChange={(e) => setTime(e.target.value)} aria-label="Time (optional)" /></div>
            </div>
            {due && <span className="text-xs text-ink/70">{relativeDay(due)}{time ? ` · ${formatTime(time)}` : ''}</span>}
          </Field>

          {due && (
            <Field label="Repeat">
              <Pills value={repeat} onChange={setRepeat} options={REPEATS} />
            </Field>
          )}

          <Field label="Priority">
            <Pills value={priority} onChange={setPriority} options={PRIORITIES} />
          </Field>

          <Field label="Project">
            <Pills value={projectId} onChange={setProjectId} options={[{ id: '', label: 'Inbox' }, ...projects.map((p) => ({ id: p.id, label: p.name, color: p.color }))]} />
          </Field>
        </div>
      </div>

      <div className="absolute inset-x-0 bottom-0 flex flex-col gap-3 bg-gradient-to-t from-canvas via-canvas/90 to-transparent px-6 pb-[calc(24px+env(safe-area-inset-bottom))] pt-8 backdrop-blur-sm">
        {task && (
          <button onClick={remove} className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-danger/15 text-sm font-semibold text-danger">
            <Trash2 size={18} strokeWidth={2} />
            Delete task
          </button>
        )}
        <button onClick={save} className="h-14 grow rounded-full bg-ink text-sm font-semibold text-white shadow-[0_12px_32px_rgba(17,17,19,0.3),inset_0_1px_0_rgba(255,255,255,0.25)]">
          {task ? 'Save changes' : 'Add task'}
        </button>
      </div>
    </div>
  );
}

export default function AddTaskPage() {
  const ready = usePersistReady();
  const { id } = useParams();
  if (id && !ready) return null;
  return <AddTaskPageForm />;
}
