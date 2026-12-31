import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  CalendarCheck2,
  CheckSquare,
  Lightbulb,
  Target,
} from 'lucide-react';
import { ModalShell } from '@/modules/content/components/ModalShell';
import { contentRepository } from '@/modules/content/repository';
import { BUILT_IN_PLATFORMS } from '@/modules/content/constants';
import { goalsRepository } from '@/modules/goals/repository';
import type { GoalCategory } from '@/modules/goals/types';
import { habitsRepository } from '@/modules/habits/repository';
import { HABIT_FREQUENCY_LABELS } from '@/modules/habits/constants';
import type { HabitCategory, HabitFrequency } from '@/modules/habits/types';
import { todayLocalIso } from '@/modules/habits/calculations';

type QuickAddKind = null | 'goal' | 'habit' | 'task' | 'idea';

interface QuickAddModalProps {
  open: boolean;
  onClose: () => void;
  goalCategories: GoalCategory[];
  habitCategories: HabitCategory[];
  onCreated: (message: string) => Promise<void>;
}

const inputCls =
  'min-h-11 w-full rounded-xl border border-border-strong bg-surface px-3.5 text-base text-text-primary placeholder:text-text-muted sm:text-sm';

export function QuickAddModal({
  open,
  onClose,
  goalCategories,
  habitCategories,
  onCreated,
}: QuickAddModalProps) {
  const [kind, setKind] = useState<QuickAddKind>(null);
  const [busy, setBusy] = useState(false);

  // Shared minimal fields
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [year, setYear] = useState(2027);
  const [frequency, setFrequency] = useState<HabitFrequency>('daily');
  const [platform, setPlatform] = useState('');

  useEffect(() => {
    if (open) {
      setKind(null);
      setTitle('');
      setDescription('');
      setCategoryId('');
      setTargetDate(todayLocalIso());
      setYear(2027);
      setFrequency('daily');
      setPlatform('');
    }
  }, [open]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed || !kind) return;

    setBusy(true);
    try {
      if (kind === 'goal') {
        await goalsRepository.createGoal({
          title: trimmed,
          year,
          categoryId: categoryId || null,
          targetDate: targetDate || null,
        });
        await onCreated(`Goal "${trimmed}" added to ${year} Goals.`);
      } else if (kind === 'habit') {
        await habitsRepository.createHabit({
          name: trimmed,
          description: '',
          categoryId: categoryId || null,
          routineId: null,
          reason: '',
          trackingMethod: 'simple',
          targetValue: null,
          targetUnit: '',
          preferredTime: 'anytime',
          customTimeLabel: '',
          startDate: todayLocalIso(),
          endDate: null,
          scheduleRule: {
            frequency,
            daysOfWeek: frequency === 'specific_days' ? [1, 3, 5] : frequency === 'weekly' ? [1] : [],
            timesPerPeriod: frequency === 'times_per_week' ? 3 : 1,
            dayOfMonth: frequency === 'monthly' ? 1 : null,
            intervalDays: frequency === 'custom' ? 2 : null,
          },
          reminder: { enabled: false, time: '08:00', daysOfWeek: [0, 1, 2, 3, 4, 5, 6] },
          linkedGoalId: null,
          notes: '',
        });
        await onCreated(`Habit "${trimmed}" added to Habits Tracker.`);
      } else if (kind === 'task') {
        await goalsRepository.createTask({
          title: trimmed,
          dueDate: targetDate || null,
          priority: 'medium',
        });
        await onCreated(`Task "${trimmed}" added.`);
      } else {
        await contentRepository.createItem({
          title: trimmed,
          description: description.trim(),
          platform: platform || null,
          inIdeasBank: true,
          ideaStatus: 'raw',
        });
        await onCreated(`Idea "${trimmed}" saved to Content Ideas Bank.`);
      }
      onClose();
    } finally {
      setBusy(false);
    }
  };

  const options = [
    {
      id: 'goal' as const,
      label: 'Goal',
      desc: 'Add an annual objective to 2027 Goals',
      icon: Target,
    },
    {
      id: 'habit' as const,
      label: 'Habit',
      desc: 'Track a recurring routine in Habits Tracker',
      icon: CalendarCheck2,
    },
    {
      id: 'task' as const,
      label: 'Task',
      desc: 'Create a dated to-do item in the shared task list',
      icon: CheckSquare,
    },
    {
      id: 'idea' as const,
      label: 'Idea',
      desc: 'Capture a content idea in Ideas Bank',
      icon: Lightbulb,
    },
  ];

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title={
        kind === null
          ? 'Quick Add'
          : `New ${kind.charAt(0).toUpperCase()}${kind.slice(1)}`
      }
      description={
        kind === null
          ? 'Save directly to the right LifeOS module—no duplicate records.'
          : 'Just the essentials now; add extra details anytime in the full section.'
      }
      maxWidthClass="max-w-lg"
    >
      {kind === null ? (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {options.map((opt) => {
            const Icon = opt.icon;
            return (
              <li key={opt.id}>
                <button
                  type="button"
                  onClick={() => {
                    setKind(opt.id);
                    setTitle('');
                    setCategoryId('');
                    if (opt.id === 'goal') setTargetDate('2027-12-31');
                    else setTargetDate(todayLocalIso());
                  }}
                  className="pressable flex w-full cursor-pointer flex-col items-start gap-2.5 rounded-2xl border border-border-subtle bg-subtle p-4 text-start hover:border-accent hover:bg-accent-soft"
                >
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent-soft text-accent-text">
                    <Icon className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-text-primary">{opt.label}</p>
                    <p className="mt-0.5 text-xs text-text-secondary">{opt.desc}</p>
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-3.5">
          <button
            type="button"
            onClick={() => setKind(null)}
            className="inline-flex w-fit cursor-pointer items-center gap-1 text-xs font-semibold text-accent-text hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Choose another type
          </button>

          <input
            required
            autoFocus
            placeholder={
              kind === 'goal'
                ? 'Goal title *'
                : kind === 'habit'
                  ? 'Habit name *'
                  : kind === 'task'
                    ? 'Task title *'
                    : 'Idea title *'
            }
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className={inputCls}
          />

          {kind === 'goal' ? (
            <div className="grid gap-2.5 sm:grid-cols-2">
              <select
                aria-label="Goal category"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className={inputCls}
              >
                <option value="">Category (optional)</option>
                {goalCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <input
                type="number"
                aria-label="Target year"
                min={2025}
                max={2050}
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
                className={inputCls}
              />
            </div>
          ) : null}

          {kind === 'habit' ? (
            <div className="grid gap-2.5 sm:grid-cols-2">
              <select
                aria-label="Habit frequency"
                value={frequency}
                onChange={(e) => setFrequency(e.target.value as HabitFrequency)}
                className={inputCls}
              >
                {(Object.entries(HABIT_FREQUENCY_LABELS) as [HabitFrequency, string][]).map(
                  ([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ),
                )}
              </select>
              <select
                aria-label="Habit category"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className={inputCls}
              >
                <option value="">Category (optional)</option>
                {habitCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          {kind === 'task' || kind === 'goal' ? (
            <label className="flex flex-col gap-1 text-xs font-semibold text-text-secondary">
              <span>{kind === 'goal' ? 'Target date (optional)' : 'Due date'}</span>
              <input
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className={inputCls}
              />
            </label>
          ) : null}

          {kind === 'idea' ? (
            <>
              <textarea
                rows={3}
                placeholder="Optional description or angle…"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-xl border border-border-strong bg-surface px-3.5 py-2.5 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
              />
              <select
                aria-label="Platform (optional)"
                value={platform}
                onChange={(e) => setPlatform(e.target.value)}
                className={inputCls}
              >
                <option value="">Platform (optional)</option>
                {BUILT_IN_PLATFORMS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </>
          ) : null}

          <div className="flex justify-end gap-2 border-t border-border-subtle pt-3">
            <button
              type="button"
              onClick={onClose}
              className="pressable min-h-10 cursor-pointer rounded-xl border border-border-strong bg-subtle px-4 text-sm font-medium text-text-primary"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy || !title.trim()}
              className="pressable min-h-10 cursor-pointer rounded-xl bg-accent px-5 text-sm font-semibold text-accent-ink hover:bg-accent-hover disabled:opacity-50"
            >
              {busy ? 'Saving…' : 'Save'}
            </button>
          </div>
        </form>
      )}
    </ModalShell>
  );
}