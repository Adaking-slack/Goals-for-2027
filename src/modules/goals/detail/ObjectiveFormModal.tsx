import { useEffect, useState, type FormEvent } from 'react';
import {
  MONTH_LABELS,
  OBJECTIVE_LEVEL_LABELS,
  OBJECTIVE_STATUS_LABELS,
  QUARTER_LABELS,
} from '../constants';
import { getWeekStartIso } from '../dates';
import { ModalShell } from '@/modules/content/components/ModalShell';
import type { GoalObjective, ObjectiveLevel, ObjectiveStatus } from '../types';

export interface ObjectiveFormValues {
  level: ObjectiveLevel;
  parentObjectiveId: string | null;
  title: string;
  description: string;
  quarter: number | null;
  month: number | null;
  weekStart: string | null;
  targetDate: string | null;
  weight: number;
  status: ObjectiveStatus;
  manualProgress: number | null;
  dependsOnObjectiveIds: string[];
  notes: string;
}

interface ObjectiveFormModalProps {
  open: boolean;
  onClose: () => void;
  existingObjective: GoalObjective | null;
  defaultLevel: ObjectiveLevel;
  defaultParentId: string | null;
  goalYear: number;
  siblingObjectives: GoalObjective[];
  onSave: (values: ObjectiveFormValues) => Promise<void>;
}

export function ObjectiveFormModal({
  open,
  onClose,
  existingObjective,
  defaultLevel,
  defaultParentId,
  goalYear,
  siblingObjectives,
  onSave,
}: ObjectiveFormModalProps) {
  const [level, setLevel] = useState<ObjectiveLevel>(defaultLevel);
  const [parentObjectiveId, setParentObjectiveId] = useState<string>('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [quarter, setQuarter] = useState<number>(1);
  const [month, setMonth] = useState<number>(1);
  const [weekStart, setWeekStart] = useState<string>(getWeekStartIso(new Date(goalYear, 0, 1)));
  const [targetDate, setTargetDate] = useState('');
  const [weight, setWeight] = useState('1');
  const [status, setStatus] = useState<ObjectiveStatus>('not_started');
  const [manualProgress, setManualProgress] = useState('');
  const [dependsOn, setDependsOn] = useState<string[]>([]);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (existingObjective) {
      setLevel(existingObjective.level);
      setParentObjectiveId(existingObjective.parentObjectiveId ?? '');
      setTitle(existingObjective.title);
      setDescription(existingObjective.description);
      setQuarter(existingObjective.quarter ?? 1);
      setMonth(existingObjective.month ?? 1);
      setWeekStart(existingObjective.weekStart ?? getWeekStartIso(new Date(goalYear, 0, 1)));
      setTargetDate(existingObjective.targetDate ?? '');
      setWeight(String(existingObjective.weight || 1));
      setStatus(existingObjective.status);
      setManualProgress(
        existingObjective.manualProgress !== null ? String(existingObjective.manualProgress) : '',
      );
      setDependsOn(existingObjective.dependsOnObjectiveIds);
      setNotes(existingObjective.notes);
    } else {
      setLevel(defaultLevel);
      setParentObjectiveId(defaultParentId ?? '');
      setTitle('');
      setDescription('');
      setQuarter(1);
      setMonth(1);
      setWeekStart(getWeekStartIso(new Date(goalYear, 0, 1)));
      setTargetDate('');
      setWeight('1');
      setStatus('not_started');
      setManualProgress('');
      setDependsOn([]);
      setNotes('');
    }
  }, [open, existingObjective, defaultLevel, defaultParentId, goalYear]);

  const validParents = siblingObjectives.filter((obj) => {
    if (existingObjective && obj.id === existingObjective.id) return false;
    if (level === 'monthly') return obj.level === 'quarterly';
    if (level === 'weekly') return obj.level === 'monthly' || obj.level === 'quarterly';
    return false;
  });

  const dependencyOptions = siblingObjectives.filter(
    (obj) => !existingObjective || obj.id !== existingObjective.id,
  );

  const toggleDep = (id: string) => {
    setDependsOn((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!title.trim()) {
      setError('Enter a title for this objective.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const parsedManual = manualProgress.trim() === '' ? null : Math.max(0, Math.min(100, Number(manualProgress) || 0));
      await onSave({
        level,
        parentObjectiveId: level === 'quarterly' ? null : parentObjectiveId || null,
        title: title.trim(),
        description: description.trim(),
        quarter: level === 'quarterly' ? quarter : level === 'monthly' ? Math.floor((month - 1) / 3) + 1 : null,
        month: level === 'monthly' ? month : null,
        weekStart: level === 'weekly' ? weekStart : null,
        targetDate: targetDate || null,
        weight: Math.max(0.1, Number(weight) || 1),
        status,
        manualProgress: parsedManual,
        dependsOnObjectiveIds: dependsOn,
        notes: notes.trim(),
      });
      onClose();
    } catch {
      setError('Unable to save this objective. Try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title={existingObjective ? 'Edit objective' : 'Add objective'}
      description="Breakdown levels are flexible — add only the quarters, months, or weeks this goal needs."
      maxWidthClass="max-w-xl"
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-4">
        {error ? (
          <p role="alert" className="rounded-xl bg-danger-bg px-3.5 py-2.5 text-sm font-medium text-danger-text">
            {error}
          </p>
        ) : null}

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="obj-level" className="text-sm font-medium text-text-primary">
              Level
            </label>
            <select
              id="obj-level"
              value={level}
              onChange={(e) => {
                setLevel(e.target.value as ObjectiveLevel);
                setParentObjectiveId('');
              }}
              className="min-h-11 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary sm:text-sm"
            >
              {Object.entries(OBJECTIVE_LEVEL_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          {level === 'quarterly' ? (
            <div className="flex flex-col gap-1.5">
              <label htmlFor="obj-quarter" className="text-sm font-medium text-text-primary">
                Quarter
              </label>
              <select
                id="obj-quarter"
                value={quarter}
                onChange={(e) => setQuarter(Number(e.target.value))}
                className="min-h-11 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary sm:text-sm"
              >
                {Object.entries(QUARTER_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          ) : level === 'monthly' ? (
            <div className="flex flex-col gap-1.5">
              <label htmlFor="obj-month" className="text-sm font-medium text-text-primary">
                Month
              </label>
              <select
                id="obj-month"
                value={month}
                onChange={(e) => setMonth(Number(e.target.value))}
                className="min-h-11 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary sm:text-sm"
              >
                {MONTH_LABELS.map((label, index) => (
                  <option key={label} value={index + 1}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="flex flex-col gap-1.5">
              <label htmlFor="obj-week" className="text-sm font-medium text-text-primary">
                Week starting (Monday)
              </label>
              <input
                id="obj-week"
                type="date"
                value={weekStart}
                onChange={(e) => setWeekStart(e.target.value)}
                className="min-h-11 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary sm:text-sm"
              />
            </div>
          )}
        </div>

        {level !== 'quarterly' && validParents.length > 0 ? (
          <div className="flex flex-col gap-1.5">
            <label htmlFor="obj-parent" className="text-sm font-medium text-text-primary">
              Parent objective (optional)
            </label>
            <select
              id="obj-parent"
              value={parentObjectiveId}
              onChange={(e) => setParentObjectiveId(e.target.value)}
              className="min-h-11 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary sm:text-sm"
            >
              <option value="">Attach directly to annual goal</option>
              {validParents.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
          </div>
        ) : null}

        <div className="flex flex-col gap-1.5">
          <label htmlFor="obj-title" className="text-sm font-medium text-text-primary">
            Objective title <span className="text-danger-text">*</span>
          </label>
          <input
            id="obj-title"
            type="text"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (error) setError(null);
            }}
            placeholder="e.g. Build foundational business analysis knowledge"
            className="min-h-11 rounded-xl border border-border-strong bg-surface px-3.5 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="obj-status" className="text-sm font-medium text-text-primary">
              Status
            </label>
            <select
              id="obj-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as ObjectiveStatus)}
              className="min-h-11 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary sm:text-sm"
            >
              {Object.entries(OBJECTIVE_STATUS_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="obj-weight" className="text-sm font-medium text-text-primary">
              Weight
            </label>
            <input
              id="obj-weight"
              type="number"
              min={0.5}
              max={10}
              step={0.5}
              value={weight}
              onChange={(e) => setWeight(e.target.value)}
              className="tabular-nums min-h-11 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary sm:text-sm"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="obj-due" className="text-sm font-medium text-text-primary">
              Target date
            </label>
            <input
              id="obj-due"
              type="date"
              value={targetDate}
              onChange={(e) => setTargetDate(e.target.value)}
              className="min-h-11 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary sm:text-sm"
            />
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="obj-manual-pct" className="text-sm font-medium text-text-primary">
            Manual progress override (optional, 0–100%)
          </label>
          <input
            id="obj-manual-pct"
            type="number"
            min={0}
            max={100}
            value={manualProgress}
            onChange={(e) => setManualProgress(e.target.value)}
            placeholder="Leave blank to calculate automatically"
            className="tabular-nums min-h-10 rounded-xl border border-border-subtle bg-surface px-3 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="obj-description" className="text-sm font-medium text-text-primary">
            Description & notes
          </label>
          <textarea
            id="obj-description"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Details or scope…"
            className="rounded-xl border border-border-subtle bg-surface px-3.5 py-2 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
          />
        </div>

        {dependencyOptions.length > 0 ? (
          <div className="flex flex-col gap-2">
            <span className="text-sm font-medium text-text-primary">
              Depends on (must happen first)
            </span>
            <ul className="grid max-h-36 gap-1.5 overflow-y-auto overscroll-contain rounded-xl border border-border-subtle bg-subtle p-2.5 sm:grid-cols-2">
              {dependencyOptions.map((dep) => (
                <li key={dep.id}>
                  <label className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-xs hover:bg-surface">
                    <input
                      type="checkbox"
                      checked={dependsOn.includes(dep.id)}
                      onChange={() => toggleDep(dep.id)}
                      className="h-4 w-4 rounded accent-[var(--accent-solid)]"
                    />
                    <span className="truncate font-medium text-text-primary">{dep.title}</span>
                  </label>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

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
            {saving ? 'Saving…' : existingObjective ? 'Save objective' : 'Add objective'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
