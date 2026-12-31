import { useEffect, useState, type FormEvent } from 'react';
import { GOAL_PRIORITY_LABELS } from '../constants';
import { ModalShell } from '@/modules/content/components/ModalShell';
import type { GoalObjective, GoalPriority, TaskItem } from '../types';

export interface TaskFormValues {
  existingTaskId: string | null;
  title: string;
  description: string;
  objectiveId: string | null;
  dueDate: string | null;
  priority: GoalPriority;
  weight: number;
  completed: boolean;
}

interface TaskFormModalProps {
  open: boolean;
  onClose: () => void;
  existingTask: TaskItem | null;
  defaultObjectiveId: string | null;
  objectives: GoalObjective[];
  unlinkableTasks: TaskItem[];
  onSave: (values: TaskFormValues) => Promise<void>;
}

export function TaskFormModal({
  open,
  onClose,
  existingTask,
  defaultObjectiveId,
  objectives,
  unlinkableTasks,
  onSave,
}: TaskFormModalProps) {
  const [linkTaskId, setLinkTaskId] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [objectiveId, setObjectiveId] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [priority, setPriority] = useState<GoalPriority>('medium');
  const [weight, setWeight] = useState('1');
  const [completed, setCompleted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setLinkTaskId('');
    if (existingTask) {
      setTitle(existingTask.title);
      setDescription(existingTask.description);
      setObjectiveId(existingTask.objectiveId ?? '');
      setDueDate(existingTask.dueDate ?? '');
      setPriority(existingTask.priority);
      setWeight(String(existingTask.weight || 1));
      setCompleted(existingTask.completed);
    } else {
      setTitle('');
      setDescription('');
      setObjectiveId(defaultObjectiveId ?? '');
      setDueDate('');
      setPriority('medium');
      setWeight('1');
      setCompleted(false);
    }
  }, [open, existingTask, defaultObjectiveId]);

  const handleSelectExisting = (id: string) => {
    setLinkTaskId(id);
    const task = unlinkableTasks.find((t) => t.id === id);
    if (task) {
      setTitle(task.title);
      setDescription(task.description);
      setDueDate(task.dueDate ?? '');
      setPriority(task.priority);
      setWeight(String(task.weight || 1));
      setCompleted(task.completed);
    }
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!title.trim()) {
      setError('Enter a task title.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await onSave({
        existingTaskId: existingTask ? existingTask.id : linkTaskId || null,
        title: title.trim(),
        description: description.trim(),
        objectiveId: objectiveId || null,
        dueDate: dueDate || null,
        priority,
        weight: Math.max(0.1, Number(weight) || 1),
        completed,
      });
      onClose();
    } catch {
      setError('Unable to save this task. Try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title={existingTask ? 'Edit linked task' : 'Add or link task'}
      description="Completing or unchecking a linked task automatically recalculates objective and goal progress."
      maxWidthClass="max-w-lg"
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-4">
        {error ? (
          <p role="alert" className="rounded-xl bg-danger-bg px-3.5 py-2.5 text-sm font-medium text-danger-text">
            {error}
          </p>
        ) : null}

        {!existingTask && unlinkableTasks.length > 0 ? (
          <div className="flex flex-col gap-1.5">
            <label htmlFor="task-existing" className="text-sm font-medium text-text-primary">
              Link an existing unlinked task (optional)
            </label>
            <select
              id="task-existing"
              value={linkTaskId}
              onChange={(e) => handleSelectExisting(e.target.value)}
              className="min-h-11 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary sm:text-sm"
            >
              <option value="">Create a new task…</option>
              {unlinkableTasks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </select>
          </div>
        ) : null}

        <div className="flex flex-col gap-1.5">
          <label htmlFor="task-title" className="text-sm font-medium text-text-primary">
            Task title <span className="text-danger-text">*</span>
          </label>
          <input
            id="task-title"
            type="text"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (error) setError(null);
            }}
            placeholder="e.g. Complete Chapter 3 practice exercises"
            className="min-h-11 rounded-xl border border-border-strong bg-surface px-3.5 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
          />
        </div>

        {objectives.length > 0 ? (
          <div className="flex flex-col gap-1.5">
            <label htmlFor="task-objective" className="text-sm font-medium text-text-primary">
              Link to objective (optional)
            </label>
            <select
              id="task-objective"
              value={objectiveId}
              onChange={(e) => setObjectiveId(e.target.value)}
              className="min-h-11 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary sm:text-sm"
            >
              <option value="">Attach directly to annual goal</option>
              {objectives.map((obj) => (
                <option key={obj.id} value={obj.id}>
                  {obj.title}
                </option>
              ))}
            </select>
          </div>
        ) : null}

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="task-due" className="text-sm font-medium text-text-primary">
              Due date
            </label>
            <input
              id="task-due"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="min-h-11 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary sm:text-sm"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="task-priority" className="text-sm font-medium text-text-primary">
              Priority
            </label>
            <select
              id="task-priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value as GoalPriority)}
              className="min-h-11 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary sm:text-sm"
            >
              {Object.entries(GOAL_PRIORITY_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="task-weight" className="text-sm font-medium text-text-primary">
              Weight
            </label>
            <input
              id="task-weight"
              type="number"
              min={0.5}
              max={10}
              step={0.5}
              value={weight}
              onChange={(e) => setWeight(e.target.value)}
              className="tabular-nums min-h-11 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary sm:text-sm"
            />
          </div>
        </div>

        <label className="flex cursor-pointer items-center gap-2.5 rounded-xl bg-subtle px-3.5 py-2.5 text-sm font-medium text-text-primary">
          <input
            type="checkbox"
            checked={completed}
            onChange={(e) => setCompleted(e.target.checked)}
            className="h-4 w-4 rounded accent-[var(--accent-solid)]"
          />
          <span>Mark completed</span>
        </label>

        <div className="flex flex-wrap justify-end gap-2.5 border-t border-border-subtle pt-4">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="pressable min-h-10 cursor-pointer rounded-xl border border-border-strong bg-subtle px-4 text-sm font-medium text-text-primary hover:bg-accent-soft"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="pressable min-h-10 cursor-pointer rounded-xl bg-accent px-5 text-sm font-semibold text-accent-ink hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving ? 'Saving…' : existingTask ? 'Save task' : 'Save linked task'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
