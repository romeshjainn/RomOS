import { Check, Flag, ListChecks, Repeat, Trash2 } from 'lucide-react';
import { SwipeRow } from '@/components/common/SwipeRow';
import { toastUndo } from '@/components/common/Feedback';
import { formatTime, isOverdue, relativeDay, tasksStore } from '../data';
import type { Project, Task } from '../types';

const CHECK = ['border-ink/30', 'border-accent-strong', 'border-warn-text', 'border-danger bg-danger/15'];
const FLAG = ['', 'text-accent-strong', 'text-warn-text', 'text-danger'];

export function TaskRow({ task, project, showProject = true, first, readOnly, onOpen }: { task: Task; project?: Project; showProject?: boolean; first?: boolean; readOnly?: boolean; onOpen: () => void }) {
  const overdue = isOverdue(task);
  const complete = () => {
    tasksStore.complete(task);
    toastUndo('Task completed', () => tasksStore.reopen(task));
  };
  const remove = () => {
    tasksStore.removeTask(task.id);
    toastUndo('Task deleted', () => tasksStore.restoreTask(task));
  };
  return (
    <SwipeRow
      leading={readOnly || task.done ? undefined : { label: 'Done', icon: <Check size={20} strokeWidth={2.5} />, className: 'bg-ok-text text-white', onAction: complete, fullSwipe: true }}
      trailing={readOnly ? undefined : { label: 'Delete', icon: <Trash2 size={20} strokeWidth={2} />, className: 'bg-danger text-white', onAction: remove }}
    >
    <div className={`flex min-h-[68px] items-center gap-3 py-3 ${first ? '' : 'border-t border-ink/10'}`}>
      <button
        type="button"
        role="checkbox"
        aria-checked={task.done}
        aria-label={task.done ? `Mark "${task.title}" not done` : `Complete "${task.title}"`}
        disabled={readOnly}
        onClick={() => {
          if (task.done) return tasksStore.reopen(task);
          complete();
        }}
        className="flex size-11 shrink-0 items-center justify-center"
      >
        <span className={`flex size-6 items-center justify-center rounded-full border-2 transition-colors ${task.done ? 'border-ok-text bg-ok-text text-white' : CHECK[task.priority]}`}>
          {task.done && <Check size={14} strokeWidth={3} />}
        </span>
      </button>
      <button type="button" onClick={onOpen} className="flex min-w-0 grow items-center gap-2 text-left">
        <span className="flex min-w-0 grow flex-col gap-0.5">
          <span className={`truncate text-base font-semibold leading-5 ${task.done ? 'text-ink/60 line-through' : ''}`}>{task.title}</span>
          <span className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-sm leading-5 text-ink/70">
            {task.due && <span className={overdue ? 'font-semibold text-danger' : ''}>{relativeDay(task.due)}{task.time ? ` · ${formatTime(task.time)}` : ''}</span>}
            {task.repeat !== 'none' && <span className="inline-flex items-center gap-1 capitalize"><Repeat size={12} strokeWidth={2} /> {task.repeat}</span>}
            {!!task.subtasks?.length && <span className="inline-flex items-center gap-1 rounded-full bg-ink/5 px-2 text-xs font-semibold"><ListChecks size={12} strokeWidth={2} />{task.subtasks.filter((s) => s.done).length}/{task.subtasks.length}</span>}
            {showProject && project && <span className="inline-flex items-center gap-1.5"><i className="size-2 rounded-full" style={{ background: project.color }} />{project.name}</span>}
            {!task.due && !(showProject && project) && task.notes && <span className="truncate">{task.notes.split('\n')[0]}</span>}
          </span>
        </span>
        {task.priority > 0 && !task.done && <Flag size={16} strokeWidth={2} fill="currentColor" aria-label={`Priority ${task.priority}`} className={`shrink-0 ${FLAG[task.priority]}`} />}
      </button>
    </div>
    </SwipeRow>
  );
}
