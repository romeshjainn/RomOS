import { useState } from 'react';
import { useDirtyGuard, useIsDirty } from '@/app/useDirtyGuard';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { Check, ChevronLeft, FolderOpen, Trash2 } from 'lucide-react';
import { confirmSheet, toastUndo } from '@/components/common/Feedback';
import { tasksStore, useProjects, useTasks } from '../data';
import { PROJECT_COLORS } from '../types';
import { usePersistReady } from '@/services/persist';

function AddProjectPageForm() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const project = useProjects().find((p) => p.id === id);
  const [name, setName] = useState(project?.name ?? '');
  const [color, setColor] = useState(project?.color ?? PROJECT_COLORS[0]);
  const [touched, setTouched] = useState(false);
  const tasks = useTasks();

  const guardedBack = useDirtyGuard(useIsDirty({ name, color }), () => navigate(project ? `/tasks?project=${project.id}` : '/tasks'));
  if (id && !project) return <Navigate to="/tasks" replace />;

  const remove = async () => {
    if (!project) return;
    const ok = await confirmSheet({ title: `Delete "${project.name}"?`, message: 'The project is removed. Its tasks are kept and move to Inbox.', confirmLabel: 'Delete project', danger: true });
    if (!ok) return;
    const snapshot = project;
    const taskIds = tasks.filter((t) => t.projectId === snapshot.id).map((t) => t.id);
    tasksStore.removeProject(snapshot.id);
    toastUndo('Project deleted', () => tasksStore.restoreProject(snapshot, taskIds));
    navigate('/tasks', { replace: true });
  };

  const save = () => {
    setTouched(true);
    if (!name.trim()) return;
    const saved = tasksStore.saveProject({ ...(project ?? {}), name: name.trim(), color });
    navigate(`/tasks?project=${saved.id}`);
  };

  return (
    <div className="relative mx-auto h-dvh max-w-[430px] overflow-hidden bg-canvas text-ink">
      <div className="pointer-events-none absolute -right-20 -top-28 size-80 rounded-full bg-mod-tasks/15 opacity-80 blur-3xl" />
      <div className="pointer-events-none absolute -left-28 top-64 size-72 rounded-full bg-accent-soft opacity-70 blur-3xl" />

      <div
        onFocus={(e) => {
          const el = e.target;
          if (el.matches('input')) setTimeout(() => el.scrollIntoView({ block: 'center', behavior: 'smooth' }), 300);
        }}
        className={`relative h-full overflow-y-auto ${project ? 'pb-[calc(168px+env(safe-area-inset-bottom))]' : 'pb-[calc(112px+env(safe-area-inset-bottom))]'} [scrollbar-width:none]`}
      >
        <header className="grid grid-cols-[44px_1fr_44px] items-center gap-4 px-6 pt-6">
          <button onClick={guardedBack} aria-label="Back" className="flex size-11 items-center justify-center rounded-full border border-ink/10 bg-white shadow-sm">
            <ChevronLeft size={22} strokeWidth={2} />
          </button>
          <h1 className="text-center font-display text-title font-semibold tracking-[-0.8px]">{project ? 'Edit project' : 'New project'}</h1>
          <span aria-hidden="true" />
        </header>

        <div className="flex flex-col gap-4 px-6 pt-6">
          <div className="flex flex-col gap-2">
            <span className="text-xs font-semibold text-ink/70">Name</span>
            <div className="flex items-center gap-3">
              <span className="flex size-14 shrink-0 items-center justify-center rounded-md" style={{ background: `${color}22`, color }}>
                <FolderOpen size={26} strokeWidth={2} />
              </span>
              <div className={`flex h-14 min-w-0 grow items-center rounded-md border bg-white px-4 ${touched && !name.trim() ? 'border-danger' : 'border-ink/10'} shadow-sm focus-within:ring-2 focus-within:ring-accent-strong/30`}>
                <input className="min-w-0 grow bg-transparent text-base outline-none placeholder:text-ink/60" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && !e.nativeEvent.isComposing && save()} enterKeyHint="done" autoCapitalize="words" autoComplete="off" placeholder="e.g. Home renovation" aria-label="Name" autoFocus={!project} />
              </div>
            </div>
            {touched && !name.trim() && <span className="text-xs text-danger">Give the project a name</span>}
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-xs font-semibold text-ink/70">Colour</span>
            <div className="flex flex-wrap gap-3">
              {PROJECT_COLORS.map((c) => (
                <button key={c} type="button" onClick={() => setColor(c)} aria-label={`Colour ${c}`} aria-pressed={color === c} className="flex size-11 items-center justify-center rounded-full text-white" style={{ background: c }}>
                  {color === c && <Check size={20} strokeWidth={3} />}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="absolute inset-x-0 bottom-0 flex flex-col gap-3 bg-gradient-to-t from-canvas via-canvas/90 to-transparent px-6 pb-[calc(24px+env(safe-area-inset-bottom))] pt-8 backdrop-blur-sm">
        {project && (
          <button onClick={remove} className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-danger/15 text-sm font-semibold text-danger">
            <Trash2 size={18} strokeWidth={2} />
            Delete project
          </button>
        )}
        <button onClick={save} className="h-14 grow rounded-full bg-ink text-sm font-semibold text-white shadow-[0_12px_32px_rgba(17,17,19,0.3),inset_0_1px_0_rgba(255,255,255,0.25)]">
          {project ? 'Save changes' : 'Create project'}
        </button>
      </div>
    </div>
  );
}

export default function AddProjectPage() {
  const ready = usePersistReady();
  const { id } = useParams();
  if (id && !ready) return null;
  return <AddProjectPageForm />;
}
