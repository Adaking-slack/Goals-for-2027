import { useEffect, useState, type FormEvent } from 'react';
import { MILESTONE_STATUS_LABELS } from '../constants';
import { ModalShell } from '@/modules/content/components/ModalShell';
import type { AnnualGoal, GoalMilestone, GoalObjective, MilestoneStatus } from '../types';

export interface MilestoneFormValues {
  goalId: string;
  objectiveId: string | null;
  title: string;
  description: string;
  targetDate: string | null;
  status: MilestoneStatus;
  weight: number;
  notes: string;
}

interface MilestoneFormModalProps {
  open: boolean;
  onClose: () => void;
  existingMilestone: GoalMilestone | null;
  goals: AnnualGoal[];
  objectives: GoalObjective[];
  defaultGoalId?: string;
  onSave: (values: MilestoneFormValues) => Promise<void>;
}

export function MilestoneFormModal({
  open,
  onClose,
  existingMilestone,
  goals,
  objectives,
  defaultGoalId,
  onSave,
}: MilestoneFormModalProps) {
  const [goalId, setGoalId] = useState('');
  const [objectiveId, setObjectiveId] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [status, setStatus] = useState<MilestoneStatus>('not_started');
  const [weight, setWeight] = useState('1');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (existingMilestone) {
      setGoalId(existingMilestone.goalId);
      setObjectiveId(existingMilestone.objectiveId ?? '');
      setTitle(existingMilestone.title);
      setDescription(existingMilestone.description);
      setTargetDate(existingMilestone.targetDate ?? '');
      setStatus(existingMilestone.status);
      setWeight(String(existingMilestone.weight || 1));
      setNotes(existingMilestone.notes);
    } else {
      setGoalId(defaultGoalId ?? goals[0]?.id ?? '');
      setObjectiveId('');
      setTitle('');
      setDescription('');
      setTargetDate('');
      setStatus('not_started');
      setWeight('1');
      setNotes('');
    }
  }, [open, existingMilestone, defaultGoalId, goals]);

  const goalObjectives = objectives.filter((obj) => obj.goalId === goalId);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!goalId) {
      setError('Select an annual goal for this milestone.');
      return;
    }
    if (!title.trim()) {
      setError('Enter a milestone title.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await onSave({
        goalId,
        objectiveId: objectiveId || null,
        title: title.trim(),
        description: description.trim(),
        targetDate: targetDate || null,
        status,
        weight: Math.max(0.1, Number(weight) || 1),
        notes: notes.trim(),
      });
      onClose();
    } catch {
      setError('Unable to save this milestone. Try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title={existingMilestone ? 'Edit milestone' : 'Add milestone'}
      description="Key checkpoints that mark tangible progress toward your goal."
      maxWidthClass="max-w-lg"
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-4">
        {error ? (
          <p role="alert" className="rounded-xl bg-danger-bg px-3.5 py-2.5 text-sm font-medium text-danger-text">
            {error}
          </p>
        ) : null}

        <div className="flex flex-col gap-1.5">
          <label htmlFor="ms-goal" className="text-sm font-medium text-text-primary">
            Annual goal <span className="text-danger-text">*</span>
          </label>
          <select
            id="ms-goal"
            value={goalId}
            onChange={(e) => {
              setGoalId(e.target.value);
              setObjectiveId('');
            }}
            className="min-h-11 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary sm:text-sm"
          >
            {goals.length === 0 ? <option value="">Create a goal first</option> : null}
            {goals.map((g) => (
              <option key={g.id} value={g.id}>
                {g.title}
              </option>
            ))}
          </select>
        </div>

        {goalObjectives.length > 0 ? (
          <div className="flex flex-col gap-1.5">
            <label htmlFor="ms-objective" className="text-sm font-medium text-text-primary">
              Related objective (optional)
            </label>
            <select
              id="ms-objective"
              value={objectiveId}
              onChange={(e) => setObjectiveId(e.target.value)}
              className="min-h-11 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary sm:text-sm"
            >
              <option value="">Attach directly to goal</option>
              {goalObjectives.map((obj) => (
                <option key={obj.id} value={obj.id}>
                  {obj.title}
                </option>
              ))}
            </select>
          </div>
        ) : null}

        <div className="flex flex-col gap-1.5">
          <label htmlFor="ms-title" className="text-sm font-medium text-text-primary">
            Milestone title <span className="text-danger-text">*</span>
          </label>
          <input
            id="ms-title"
            type="text"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (error) setError(null);
            }}
            placeholder="e.g. Register for examinations"
            className="min-h-11 rounded-xl border border-border-strong bg-surface px-3.5 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="ms-status" className="text-sm font-medium text-text-primary">
              Status
            </label>
            <select
              id="ms-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as MilestoneStatus)}
              className="min-h-11 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary sm:text-sm"
            >
              {Object.entries(MILESTONE_STATUS_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="ms-date" className="text-sm font-medium text-text-primary">
              Target date
            </label>
            <input
              id="ms-date"
              type="date"
              value={targetDate}
              onChange={(e) => setTargetDate(e.target.value)}
              className="min-h-11 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary sm:text-sm"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="ms-weight" className="text-sm font-medium text-text-primary">
              Weight
            </label>
            <input
              id="ms-weight"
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

        <div className="flex flex-col gap-1.5">
          <label htmlFor="ms-desc" className="text-sm font-medium text-text-primary">
            Description
          </label>
          <textarea
            id="ms-desc"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="What marks this checkpoint complete?"
            className="rounded-xl border border-border-subtle bg-surface px-3.5 py-2 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="ms-notes" className="text-sm font-medium text-text-primary">
            Notes
          </label>
          <textarea
            id="ms-notes"
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Extra context…"
            className="rounded-xl border border-border-subtle bg-surface px-3.5 py-2 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
          />
        </div>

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
            {saving ? 'Saving…' : existingMilestone ? 'Save milestone' : 'Add milestone'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
