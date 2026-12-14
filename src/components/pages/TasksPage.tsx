import React, { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Plus, Trash2 } from 'lucide-react';
import { useI18n } from '../../i18n';
import { useApp } from '../../context/AppContext';
import { Modal, PageHeader } from '../ui/Primitives';
import type { TaskPriority, TaskStatus } from '../../types/edu';

export function TasksPage() {
  const { t, lang, meta, formatDate } = useI18n();
  const { currentUser, scopedState, fullState, addTask, updateTaskStatus, deleteTask, pushToast } =
    useApp();

  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [assigneeId, setAssigneeId] = useState(
    fullState.users.find((u) => u.role !== 'parent')?.id ?? ''
  );
  const [dueDate, setDueDate] = useState('2026-12-10');
  const [err, setErr] = useState('');

  const staffUsers = useMemo(
    () => fullState.users.filter((u) => u.role !== 'parent'),
    [fullState.users]
  );

  const columns: {
    key: 'pending' | 'in_progress' | 'done';
    title: string;
    items: typeof scopedState.tasks;
  }[] = useMemo(
    () => [
      {
        key: 'pending',
        title: t.tasks.colPending,
        items: scopedState.tasks.filter((tk) => tk.status === 'pending' || tk.status === 'overdue'),
      },
      {
        key: 'in_progress',
        title: t.tasks.colInProgress,
        items: scopedState.tasks.filter((tk) => tk.status === 'in_progress'),
      },
      {
        key: 'done',
        title: t.tasks.colDone,
        items: scopedState.tasks.filter((tk) => tk.status === 'done'),
      },
    ],
    [scopedState.tasks, t.tasks.colPending, t.tasks.colInProgress, t.tasks.colDone]
  );

  const NextIcon = meta.dir === 'rtl' ? ArrowLeft : ArrowRight;
  const PrevIcon = meta.dir === 'rtl' ? ArrowRight : ArrowLeft;

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !assigneeId || !dueDate) {
      setErr(t.common.errorRequired);
      return;
    }
    const assignee = staffUsers.find((u) => u.id === assigneeId);
    addTask({
      title: title.trim(),
      description: description.trim() || title.trim(),
      priority,
      status: 'pending',
      assigneeId,
      assigneeName: assignee ? (lang === 'ar' ? assignee.name : assignee.nameFr) : '',
      dueDate,
      createdBy: currentUser?.id ?? 'user-director-1',
    });
    setTitle('');
    setDescription('');
    setErr('');
    setModalOpen(false);
    pushToast(t.common.successSaved, 'success');
  };

  const nextStatus = (current: TaskStatus): TaskStatus | null => {
    if (current === 'pending' || current === 'overdue') return 'in_progress';
    if (current === 'in_progress') return 'done';
    return null;
  };

  const prevStatus = (current: TaskStatus): TaskStatus | null => {
    if (current === 'done') return 'in_progress';
    if (current === 'in_progress') return 'pending';
    return null;
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.tasks.title}
        subtitle={t.tasks.subtitle}
        actions={
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-800 dark:bg-blue-600 cursor-pointer whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{t.tasks.addTask}</span>
          </button>
        }
      />

      {/* Kanban 3-Column Board */}
      <div className="grid gap-5 lg:grid-cols-3">
        {columns.map((col) => (
          <section
            key={col.key}
            data-testid={`kanban-col-${col.key}`}
            className="flex flex-col rounded-xl border border-slate-200 bg-slate-100/60 p-4 dark:border-slate-800 dark:bg-slate-900/50"
          >
            <div className="mb-3 flex items-center justify-between border-b border-slate-200 pb-2.5 dark:border-slate-800">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">{col.title}</h2>
              <span className="font-mono-tabular text-xs font-bold text-slate-500 dark:text-slate-400">
                {col.items.length}
              </span>
            </div>

            <div className="space-y-3">
              {col.items.length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-400">{t.common.noData}</p>
              ) : (
                col.items.map((task) => {
                  const next = nextStatus(task.status);
                  const prev = prevStatus(task.status);
                  return (
                    <article
                      key={task.id}
                      className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
                    >
                      <div className="flex items-start justify-between gap-2 text-xs">
                        <span
                          className={`font-bold ${
                            task.priority === 'high'
                              ? 'text-red-600 dark:text-red-400'
                              : task.priority === 'medium'
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {task.priority === 'high'
                            ? t.tasks.priorityHigh
                            : task.priority === 'medium'
                              ? t.tasks.priorityMedium
                              : t.tasks.priorityLow}
                          {task.status === 'overdue' ? ` · ${t.tasks.statusOverdue}` : ''}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            deleteTask(task.id);
                            pushToast(t.common.successDeleted, 'info');
                          }}
                          aria-label={`${t.common.delete} ${task.title}`}
                          className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-700 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <h3 className="mt-1.5 text-sm font-bold text-slate-900 dark:text-white">
                        {task.title}
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                        {task.description}
                      </p>

                      <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
                        <span className="truncate">{task.assigneeName}</span>
                        <span className="font-mono-tabular shrink-0">{formatDate(task.dueDate)}</span>
                      </div>

                      <div className="mt-3 flex items-center justify-between gap-2">
                        {prev ? (
                          <button
                            type="button"
                            onClick={() => {
                              updateTaskStatus(task.id, prev);
                              pushToast(t.common.successSaved, 'success');
                            }}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <PrevIcon className="h-3 w-3" />
                            <span>{t.tasks.movePrev}</span>
                          </button>
                        ) : (
                          <span />
                        )}
                        {next && (
                          <button
                            type="button"
                            onClick={() => {
                              updateTaskStatus(task.id, next);
                              pushToast(t.common.successSaved, 'success');
                            }}
                            className="inline-flex items-center gap-1 rounded-md bg-blue-900 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-blue-800 dark:bg-blue-600 cursor-pointer"
                          >
                            <span>{t.tasks.moveNext}</span>
                            <NextIcon className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })
              )}
            </div>
          </section>
        ))}
      </div>

      {/* Add Task Modal */}
      <Modal open={modalOpen} title={t.tasks.addTask} onClose={() => setModalOpen(false)}>
        <form onSubmit={handleCreate} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-semibold">{t.tasks.taskTitle}</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">{t.assignments.description}</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">{t.tasks.assignee}</label>
              <select
                value={assigneeId}
                onChange={(e) => setAssigneeId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              >
                {staffUsers.map((u) => (
                  <option key={u.id} value={u.id}>
                    {lang === 'ar' ? u.name : u.nameFr}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">{t.common.status}</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="high">{t.tasks.priorityHigh}</option>
                <option value="medium">{t.tasks.priorityMedium}</option>
                <option value="low">{t.tasks.priorityLow}</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">{t.tasks.deadline}</label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono-tabular dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
          </div>
          {err && <p className="text-xs font-semibold text-red-600">{err}</p>}
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold dark:border-slate-700 cursor-pointer"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              className="rounded-lg bg-blue-900 px-4 py-2 text-xs font-bold text-white dark:bg-blue-600 cursor-pointer"
            >
              {t.common.save}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
