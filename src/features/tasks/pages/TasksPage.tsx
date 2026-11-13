import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { CheckCircle2, ChevronLeft, ChevronRight, FolderOpen, Inbox, ListTodo, Pencil, Plus, Search } from 'lucide-react';
import { TaskRow } from '../components/TaskRow';
import { BUCKET_LABEL, bucketOf, groupByBucket, projectProgress, searchTasks, sortTasks, useProjects, useTasks } from '../data';
import type { SortMode, Task } from '../types';

type View = 'today' | 'upcoming' | 'inbox' | 'projects' | 'done';

let lastView: View = 'today';
let lastSort: SortMode = 'due';
const SORTS: { id: SortMode; label: string }[] = [
  { id: 'due', label: 'Due' },
  { id: 'priority', label: 'Priority' },
  { id: 'created', label: 'Newest' },
];
const historyRows = new WeakSet<object>();

const card = 'rounded-[28px] border border-ink/5 bg-white px-4 shadow-card';
const label = 'text-xs font-semibold uppercase tracking-[0.8px] text-ink/70';

function Empty({ icon: Icon, title, text, action }: { icon: typeof Inbox; title: string; text: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-10 pt-16 text-center">
      <span className="flex size-16 items-center justify-center rounded-[20px] bg-white shadow-card">
        <Icon size={30} strokeWidth={2} />
      </span>
      <h2 className="pt-4 font-display text-xl font-semibold">{title}</h2>
      <p className="pt-2 text-sm text-ink/70">{text}</p>
      {action}
    </div>
  );
}

function Progress({ value, color }: { value: number; color?: string }) {
  return (
    <span className="block h-2 grow overflow-hidden rounded-full bg-ink/10">
      <span className="block h-full rounded-full" style={{ width: `${Math.round(value * 100)}%`, background: color ?? 'var(--color-mod-tasks)' }} />
    </span>
  );
}

export default function TasksPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const tasks = useTasks();
  const projects = useProjects();
  const [view, setView] = useState<View>(lastView);
  const [q, setQ] = useState('');
  const [sort, setSortState] = useState<SortMode>(lastSort);
  const setSort = (s: SortMode) => { lastSort = s; setSortState(s); };
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);

  const projectId = params.get('project');
  const activeProject = projectId ? projects.find((p) => p.id === projectId) : undefined;
  const byId = useMemo(() => new Map(projects.map((p) => [p.id, p])), [projects]);
  const open = useMemo(() => tasks.filter((t) => !t.done), [tasks]);
  const todayList = useMemo(() => sortTasks(open.filter((t) => ['overdue', 'today'].includes(bucketOf(t))), sort), [open, now, sort]);
  const counts = { today: todayList.length, inbox: open.filter((t) => !t.projectId).length };

  const rows = (list: Task[], showProject = true) => (
    <div className={card}>
      {list.map((t, i) => <TaskRow key={`${t.id}-${t.completedAt ?? ''}`} task={t} readOnly={historyRows.has(t)} first={i === 0} project={t.projectId ? byId.get(t.projectId) : undefined} showProject={showProject} onOpen={() => navigate(activeProject ? `/tasks/${t.id}/edit?project=${activeProject.id}` : `/tasks/${t.id}/edit`)} />)}
    </div>
  );
  const newTask = () => navigate(activeProject ? `/tasks/new?project=${activeProject.id}` : '/tasks/new');

  const body = () => {
    if (q.trim()) {
      const hits = sortTasks(searchTasks(activeProject ? tasks.filter((t) => t.projectId === activeProject.id) : tasks, q, projects));
      return hits.length ? rows(hits, !activeProject) : <p className="py-12 text-center text-sm text-ink/70">No tasks match “{q}”</p>;
    }
    if (activeProject) {
      const list = tasks.filter((t) => t.projectId === activeProject.id);
      const p = projectProgress(activeProject.id, tasks);
      const done = list.filter((t) => t.done).sort((a, b) => (b.completedAt ?? 0) - (a.completedAt ?? 0));
      return (
        <>
          <div className="flex items-center gap-3 pb-4">
            <Progress value={p.total ? p.done / p.total : 0} color={activeProject.color} />
            <span className="shrink-0 text-sm text-ink/70">{p.done} of {p.total} done</span>
          </div>
          {list.length === 0 ? (
            <p className="py-12 text-center text-sm text-ink/70">No tasks in this project yet</p>
          ) : (
            <>
              {list.some((t) => !t.done) && rows(sortTasks(list.filter((t) => !t.done)), false)}
              {done.length > 0 && <><div className={`${label} pb-2 pt-5`}>Completed</div>{rows(done, false)}</>}
            </>
          )}
        </>
      );
    }
    switch (view) {
      case 'today':
        return todayList.length ? rows(todayList) : <Empty icon={CheckCircle2} title="Nothing due today" text="Enjoy the free time — or plan something in Upcoming." />;
      case 'upcoming': {
        const groups = groupByBucket(open.filter((t) => !['overdue', 'today'].includes(bucketOf(t))), sort);
        return groups.length ? (
          groups.map((g) => (
            <div key={g.bucket} className="pb-4">
              <div className={`${label} pb-2`}>{BUCKET_LABEL[g.bucket]} · {g.tasks.length}</div>
              {rows(g.tasks)}
            </div>
          ))
        ) : (
          <Empty icon={ListTodo} title="Nothing upcoming" text="Tasks with later dates — or no date — show up here." />
        );
      }
      case 'inbox': {
        const list = sortTasks(open.filter((t) => !t.projectId), sort);
        return list.length ? rows(list, false) : <Empty icon={Inbox} title="Inbox zero" text="Tasks without a project land here." />;
      }
      case 'projects':
        return projects.length ? (
          <>
            <div className={card}>
              {[...projects].sort((a, b) => a.name.localeCompare(b.name)).map((p, i) => {
                const pr = projectProgress(p.id, tasks);
                return (
                  <button key={p.id} onClick={() => setParams({ project: p.id })} className={`flex min-h-[72px] w-full items-center gap-3 py-3 text-left ${i ? 'border-t border-ink/10' : ''}`}>
                    <span className="flex size-11 shrink-0 items-center justify-center rounded-md" style={{ background: `${p.color}22`, color: p.color }}>
                      <FolderOpen size={22} strokeWidth={2} />
                    </span>
                    <span className="flex min-w-0 grow flex-col gap-1.5">
                      <span className="truncate text-base font-semibold leading-5">{p.name}</span>
                      <span className="flex items-center gap-2 text-xs text-ink/70"><Progress value={pr.total ? pr.done / pr.total : 0} color={p.color} />{pr.done}/{pr.total}{pr.overdue > 0 && <span className="shrink-0 font-semibold text-danger">{pr.overdue} overdue</span>}</span>
                    </span>
                    <ChevronRight size={18} strokeWidth={2} className="shrink-0 text-ink/40" />
                  </button>
                );
              })}
            </div>
            <button onClick={() => navigate('/tasks/projects/new')} className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-full border border-ink/10 bg-white text-sm font-semibold">
              <Plus size={18} strokeWidth={2} /> New project
            </button>
          </>
        ) : (
          <Empty icon={FolderOpen} title="No projects yet" text="Group related tasks — Work, Home, Trip planning…" action={<button onClick={() => navigate('/tasks/projects/new')} className="mt-6 h-12 rounded-full bg-ink px-6 text-sm font-semibold text-white">Create a project</button>} />
        );
      case 'done': {
        const list = tasks
          .flatMap((t) => (t.done ? [t] : t.repeat !== 'none' ? (t.completions ?? []).map((ts) => {
            const row = { ...t, done: true, completedAt: ts, due: undefined, time: undefined };
            historyRows.add(row);
            return row;
          }) : []))
          .sort((a, b) => (b.completedAt ?? 0) - (a.completedAt ?? 0))
          .slice(0, 100);
        return list.length ? rows(list) : <Empty icon={CheckCircle2} title="Nothing completed yet" text="Ticked-off tasks are kept here." />;
      }
    }
  };

  const tabs: { id: View; label: string }[] = [
    { id: 'today', label: counts.today ? `Today · ${counts.today}` : 'Today' },
    { id: 'upcoming', label: 'Upcoming' },
    { id: 'inbox', label: counts.inbox ? `Inbox · ${counts.inbox}` : 'Inbox' },
    { id: 'projects', label: 'Projects' },
    { id: 'done', label: 'Done' },
  ];

  return (
    <div className="relative mx-auto h-dvh max-w-[430px] overflow-hidden bg-canvas text-ink">
      <div className="pointer-events-none absolute -right-20 -top-28 size-80 rounded-full bg-mod-tasks/15 opacity-80 blur-3xl" />
      <div className="pointer-events-none absolute -left-28 top-64 size-72 rounded-full bg-accent-soft opacity-70 blur-3xl" />

      <div className="relative h-full overflow-y-auto pb-[calc(112px+env(safe-area-inset-bottom))] [scrollbar-width:none]">
        <header className="grid grid-cols-[44px_1fr_44px] items-center gap-4 px-6 pt-6">
          <button onClick={() => (activeProject ? (setQ(''), navigate('/tasks', { replace: true })) : navigate('/'))} aria-label="Back" className="flex size-11 shrink-0 items-center justify-center rounded-full border border-ink/10 bg-white shadow-sm">
            <ChevronLeft size={22} strokeWidth={2} />
          </button>
          <div className="flex flex-col items-center text-center">
            <h1 className="max-w-full truncate font-display text-title font-semibold tracking-[-0.8px]">{activeProject ? activeProject.name : 'Tasks'}</h1>
            {!activeProject && <p className="text-sm text-ink/70">{open.length} open {open.length === 1 ? 'task' : 'tasks'}</p>}
          </div>
          {activeProject ? (
            <button onClick={() => navigate(`/tasks/projects/${activeProject.id}/edit`)} aria-label="Edit project" className="flex size-11 items-center justify-center rounded-full border border-ink/10 bg-white shadow-sm">
              <Pencil size={19} strokeWidth={2} />
            </button>
          ) : (
            <span aria-hidden="true" />
          )}
        </header>

        {tasks.length > 0 && (
          <section className="px-6 pt-6">
            <label className="flex h-12 items-center gap-3 rounded-full border border-ink/10 bg-white px-4 shadow-sm">
              <Search size={20} strokeWidth={2} className="shrink-0 text-ink/70" />
              <input type="search" enterKeyHint="search" autoCapitalize="none" autoCorrect="off" autoComplete="off" spellCheck={false} value={q} onChange={(e) => setQ(e.target.value)} placeholder={activeProject ? `Search in ${activeProject.name}` : 'Search tasks'} aria-label="Search tasks" className="min-w-0 grow bg-transparent text-base outline-none placeholder:text-ink/60 [&::-webkit-search-cancel-button]:appearance-none [&::-webkit-search-decoration]:appearance-none" />
            </label>
          </section>
        )}
        {!activeProject && !q.trim() && (
          <section className="px-6 pt-4">
            <div className="flex gap-2 overflow-x-auto py-1 [scrollbar-width:none] [mask-image:linear-gradient(to_right,black_calc(100%-24px),transparent)]">
              {tabs.map((t) => (
                <button key={t.id} onClick={() => { lastView = t.id; setView(t.id); }} aria-pressed={view === t.id} className={`flex h-11 shrink-0 items-center rounded-full px-4 text-sm font-semibold transition-colors ${view === t.id ? 'bg-ink text-white' : 'border border-ink/10 bg-white text-ink'}`}>
                  {t.label}
                </button>
              ))}
            </div>
            {['today', 'upcoming', 'inbox'].includes(view) && tasks.length > 0 && (
              <div role="group" aria-label="Sort tasks" className="flex items-center gap-1 pt-1">
                <span className="pr-1 text-xs font-semibold text-ink/70">Sort</span>
                {SORTS.map((s) => (
                  <button key={s.id} onClick={() => setSort(s.id)} aria-pressed={sort === s.id} className={`flex h-11 items-center rounded-full px-3 text-sm font-semibold ${sort === s.id ? 'text-ink underline decoration-2 underline-offset-4' : 'text-ink/70'}`}>
                    {s.label}
                  </button>
                ))}
              </div>
            )}
          </section>
        )}

        <section className="px-6 pt-4">
          {tasks.length === 0 && !activeProject && view !== 'projects' ? (
            <Empty icon={ListTodo} title="No tasks yet" text="Capture what needs doing, give it a date and priority, and tick it off." action={<button onClick={newTask} className="mt-6 h-12 rounded-full bg-ink px-6 text-sm font-semibold text-white">Add your first task</button>} />
          ) : (
            body()
          )}
        </section>
      </div>

      <button onClick={newTask} aria-label="New task" className="absolute bottom-[calc(24px+env(safe-area-inset-bottom))] right-6 flex size-14 items-center justify-center rounded-full bg-ink text-white shadow-[0_12px_32px_rgba(17,17,19,0.3),inset_0_1px_0_rgba(255,255,255,0.25)]">
        <Plus size={26} strokeWidth={2} />
      </button>
    </div>
  );
}
