import { useEffect, useState, type FormEvent } from 'react';
import { Bell, ChevronDown, ChevronUp } from 'lucide-react';
import { ModalShell } from '@/modules/content/components/ModalShell';
import {
  DAY_OF_WEEK_SHORT,
  HABIT_FREQUENCY_LABELS,
  HABIT_TIME_LABELS,
  HABIT_TRACKING_LABELS,
} from '../constants';
import { getScheduleForDate, todayLocalIso } from '../calculations';
import { getNotificationPermissionState, requestNotificationPermission } from '../notifications';
import type { CreateHabitInput, UpdateHabitInput } from '../repository';
import type {
  Habit,
  HabitCategory,
  HabitFrequency,
  HabitRoutine,
  HabitTimeOfDay,
  HabitTrackingMethod,
} from '../types';

interface HabitFormModalProps {
  open: boolean;
  onClose: () => void;
  habit?: Habit | null;
  categories: HabitCategory[];
  routines: HabitRoutine[];
  goals: Array<{ id: string; title: string; year: number }>;
  onCreate: (input: CreateHabitInput) => Promise<void>;
  onUpdate: (id: string, input: UpdateHabitInput) => Promise<void>;
}

export function HabitFormModal({
  open,
  onClose,
  habit,
  categories,
  routines,
  goals,
  onCreate,
  onUpdate,
}: HabitFormModalProps) {
  const isEdit = Boolean(habit);
  const today = todayLocalIso();

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [reason, setReason] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [routineId, setRoutineId] = useState('');
  const [frequency, setFrequency] = useState<HabitFrequency>('daily');
  const [daysOfWeek, setDaysOfWeek] = useState<number[]>([1, 2, 3, 4, 5]);
  const [timesPerPeriod, setTimesPerPeriod] = useState(3);
  const [dayOfMonth, setDayOfMonth] = useState(1);
  const [intervalDays, setIntervalDays] = useState(2);
  const [scheduleEffectiveFrom, setScheduleEffectiveFrom] = useState(today);

  const [trackingMethod, setTrackingMethod] = useState<HabitTrackingMethod>('simple');
  const [targetValue, setTargetValue] = useState('');
  const [targetUnit, setTargetUnit] = useState('');
  const [preferredTime, setPreferredTime] = useState<HabitTimeOfDay>('anytime');
  const [customTimeLabel, setCustomTimeLabel] = useState('');
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState('');

  const [reminderEnabled, setReminderEnabled] = useState(false);
  const [reminderTime, setReminderTime] = useState('08:00');
  const [reminderDays, setReminderDays] = useState<number[]>([0, 1, 2, 3, 4, 5, 6]);
  const [permMessage, setPermMessage] = useState<string | null>(null);

  const [linkedGoalId, setLinkedGoalId] = useState('');
  const [notes, setNotes] = useState('');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setPermMessage(null);
    if (habit) {
      const activeRule = getScheduleForDate(habit, today) ?? habit.scheduleHistory[0];
      setName(habit.name);
      setDescription(habit.description);
      setReason(habit.reason);
      setCategoryId(habit.categoryId ?? '');
      setRoutineId(habit.routineId ?? '');
      setFrequency(activeRule?.frequency ?? 'daily');
      setDaysOfWeek(activeRule?.daysOfWeek?.length ? activeRule.daysOfWeek : [1, 3, 5]);
      setTimesPerPeriod(activeRule?.timesPerPeriod ?? 3);
      setDayOfMonth(activeRule?.dayOfMonth ?? 1);
      setIntervalDays(activeRule?.intervalDays ?? 2);
      setScheduleEffectiveFrom(today);
      setTrackingMethod(habit.trackingMethod);
      setTargetValue(habit.targetValue ? String(habit.targetValue) : '');
      setTargetUnit(habit.targetUnit);
      setPreferredTime(habit.preferredTime);
      setCustomTimeLabel(habit.customTimeLabel);
      setStartDate(habit.startDate);
      setEndDate(habit.endDate ?? '');
      setReminderEnabled(habit.reminder?.enabled ?? false);
      setReminderTime(habit.reminder?.time || '08:00');
      setReminderDays(
        habit.reminder?.daysOfWeek?.length ? habit.reminder.daysOfWeek : [0, 1, 2, 3, 4, 5, 6],
      );
      setLinkedGoalId(habit.linkedGoalId ?? '');
      setNotes(habit.notes);
      setShowAdvanced(Boolean(habit.description || habit.reason || habit.endDate || habit.notes || habit.linkedGoalId || habit.reminder?.enabled));
    } else {
      setName('');
      setDescription('');
      setReason('');
      setCategoryId(categories[0]?.id ?? '');
      setRoutineId('');
      setFrequency('daily');
      setDaysOfWeek([1, 3, 5]);
      setTimesPerPeriod(3);
      setDayOfMonth(1);
      setIntervalDays(2);
      setScheduleEffectiveFrom(today);
      setTrackingMethod('simple');
      setTargetValue('');
      setTargetUnit('');
      setPreferredTime('anytime');
      setCustomTimeLabel('');
      setStartDate(today);
      setEndDate('');
      setReminderEnabled(false);
      setReminderTime('08:00');
      setReminderDays([0, 1, 2, 3, 4, 5, 6]);
      setLinkedGoalId('');
      setNotes('');
      setShowAdvanced(false);
    }
  }, [open, habit, categories, today]);

  const toggleDay = (arr: number[], day: number, setter: (v: number[]) => void) => {
    if (arr.includes(day)) {
      if (arr.length === 1) return; // keep at least 1 day selected
      setter(arr.filter((d) => d !== day));
    } else {
      setter([...arr, day].sort((a, b) => a - b));
    }
  };

  const handleToggleReminder = async (checked: boolean) => {
    setReminderEnabled(checked);
    setPermMessage(null);
    if (checked) {
      const state = getNotificationPermissionState();
      if (state === 'unsupported') {
        setPermMessage(
          'Browser notifications are not supported here. Reminders will still appear inside the Habit Dashboard while the app is open.',
        );
      } else if (state === 'default') {
        const res = await requestNotificationPermission();
        if (res === 'denied') {
          setPermMessage(
            'Notification permission was denied. Reminders will remain visible inside the app while open.',
          );
        } else if (res === 'granted') {
          setPermMessage('Browser notifications enabled while LifeOS is open.');
        }
      } else if (state === 'denied') {
        setPermMessage(
          'Notifications are blocked in browser settings. Reminders will appear in-app while open.',
        );
      }
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Enter a name for this habit.');
      return;
    }

    if (endDate && endDate < startDate) {
      setError('End date cannot be earlier than the start date.');
      return;
    }

    let parsedTarget: number | null = null;
    if (trackingMethod === 'quantity' || trackingMethod === 'duration') {
      const num = Number(targetValue);
      if (!Number.isFinite(num) || num <= 0) {
        setError(
          trackingMethod === 'duration'
            ? 'Enter a target duration in minutes greater than zero.'
            : 'Enter a target quantity greater than zero.',
        );
        return;
      }
      parsedTarget = num;
    } else if (trackingMethod === 'frequency') {
      parsedTarget = Math.max(1, timesPerPeriod);
    }

    setBusy(true);
    setError(null);
    try {
      const common: CreateHabitInput = {
        name: trimmed,
        description,
        categoryId: categoryId || null,
        routineId: routineId || null,
        reason,
        trackingMethod,
        targetValue: parsedTarget,
        targetUnit:
          trackingMethod === 'duration' && !targetUnit.trim()
            ? 'minutes'
            : targetUnit,
        preferredTime,
        customTimeLabel,
        startDate,
        endDate: endDate || null,
        scheduleRule: {
          frequency,
          daysOfWeek:
            frequency === 'specific_days'
              ? daysOfWeek
              : frequency === 'weekly'
                ? [daysOfWeek[0] ?? 1]
                : [],
          timesPerPeriod: Math.max(1, timesPerPeriod),
          dayOfMonth: frequency === 'monthly' ? Math.min(31, Math.max(1, dayOfMonth)) : null,
          intervalDays: frequency === 'custom' ? Math.max(1, intervalDays) : null,
        },
        reminder: {
          enabled: reminderEnabled,
          time: reminderTime,
          daysOfWeek: reminderDays,
        },
        linkedGoalId: linkedGoalId || null,
        notes,
      };

      if (habit) {
        await onUpdate(habit.id, { ...common, scheduleEffectiveFrom });
      } else {
        await onCreate(common);
      }
      onClose();
    } catch {
      setError('Could not save this habit. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title={isEdit ? 'Edit habit' : 'Create habit'}
      description={
        isEdit
          ? 'Changing a future schedule preserves all past completion history.'
          : 'Only a habit name is required—add scheduling, routines, or targets as needed.'
      }
      maxWidthClass="max-w-2xl"
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-4">
        {error ? (
          <p
            role="alert"
            className="rounded-xl bg-danger-bg px-3.5 py-2.5 text-sm font-medium text-danger-text"
          >
            {error}
          </p>
        ) : null}

        <div className="flex flex-col gap-1.5">
          <label htmlFor="hab-name" className="text-xs font-semibold text-text-secondary">
            Habit name <span className="text-danger-text">*</span>
          </label>
          <input
            id="hab-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., Read 20 pages, Exercise, Study ICAN"
            className="min-h-11 rounded-xl border border-border-strong bg-surface px-3.5 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
            required
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="hab-category" className="text-xs font-semibold text-text-secondary">
              Category
            </label>
            <select
              id="hab-category"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="min-h-11 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary sm:text-sm"
            >
              <option value="">Uncategorized</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="hab-routine" className="text-xs font-semibold text-text-secondary">
              Routine (optional)
            </label>
            <select
              id="hab-routine"
              value={routineId}
              onChange={(e) => setRoutineId(e.target.value)}
              className="min-h-11 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary sm:text-sm"
            >
              <option value="">Standalone habit</option>
              {routines.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Frequency & Schedule */}
        <div className="flex flex-col gap-3 rounded-2xl bg-subtle p-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="hab-frequency" className="text-xs font-semibold text-text-secondary">
                Frequency
              </label>
              <select
                id="hab-frequency"
                value={frequency}
                onChange={(e) => setFrequency(e.target.value as HabitFrequency)}
                className="min-h-10 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary sm:text-sm"
              >
                {(Object.entries(HABIT_FREQUENCY_LABELS) as [HabitFrequency, string][]).map(
                  ([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ),
                )}
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="hab-time" className="text-xs font-semibold text-text-secondary">
                Preferred time
              </label>
              <select
                id="hab-time"
                value={preferredTime}
                onChange={(e) => setPreferredTime(e.target.value as HabitTimeOfDay)}
                className="min-h-10 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary sm:text-sm"
              >
                {(Object.entries(HABIT_TIME_LABELS) as [HabitTimeOfDay, string][]).map(
                  ([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ),
                )}
              </select>
            </div>
          </div>

          {frequency === 'specific_days' ? (
            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-text-secondary">Scheduled days</span>
              <div className="flex flex-wrap gap-1.5">
                {DAY_OF_WEEK_SHORT.map((label, idx) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => toggleDay(daysOfWeek, idx, setDaysOfWeek)}
                    aria-pressed={daysOfWeek.includes(idx)}
                    className={`pressable min-h-9 min-w-11 cursor-pointer rounded-xl border px-2.5 text-xs font-semibold ${
                      daysOfWeek.includes(idx)
                        ? 'border-accent bg-accent text-accent-ink'
                        : 'border-border-subtle bg-surface text-text-secondary hover:text-text-primary'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {frequency === 'weekly' ? (
            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-text-secondary">Preferred day</span>
              <div className="flex flex-wrap gap-1.5">
                {DAY_OF_WEEK_SHORT.map((label, idx) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => setDaysOfWeek([idx])}
                    aria-pressed={daysOfWeek[0] === idx}
                    className={`pressable min-h-9 min-w-11 cursor-pointer rounded-xl border px-2.5 text-xs font-semibold ${
                      daysOfWeek[0] === idx
                        ? 'border-accent bg-accent text-accent-ink'
                        : 'border-border-subtle bg-surface text-text-secondary hover:text-text-primary'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {frequency === 'times_per_week' ? (
            <label className="flex items-center gap-3 text-xs font-medium text-text-secondary">
              <span>Times per week:</span>
              <input
                type="number"
                min={1}
                max={7}
                value={timesPerPeriod}
                onChange={(e) => setTimesPerPeriod(Number(e.target.value))}
                className="tabular-nums min-h-9 w-20 rounded-xl border border-border-strong bg-surface px-2.5 text-base text-text-primary sm:text-sm"
              />
            </label>
          ) : null}

          {frequency === 'monthly' ? (
            <label className="flex items-center gap-3 text-xs font-medium text-text-secondary">
              <span>Day of month (1–31):</span>
              <input
                type="number"
                min={1}
                max={31}
                value={dayOfMonth}
                onChange={(e) => setDayOfMonth(Number(e.target.value))}
                className="tabular-nums min-h-9 w-20 rounded-xl border border-border-strong bg-surface px-2.5 text-base text-text-primary sm:text-sm"
              />
            </label>
          ) : null}

          {frequency === 'custom' ? (
            <label className="flex items-center gap-3 text-xs font-medium text-text-secondary">
              <span>Repeat every</span>
              <input
                type="number"
                min={1}
                max={365}
                value={intervalDays}
                onChange={(e) => setIntervalDays(Number(e.target.value))}
                className="tabular-nums min-h-9 w-20 rounded-xl border border-border-strong bg-surface px-2.5 text-base text-text-primary sm:text-sm"
              />
              <span>days</span>
            </label>
          ) : null}

          {preferredTime === 'custom' ? (
            <input
              type="text"
              value={customTimeLabel}
              onChange={(e) => setCustomTimeLabel(e.target.value)}
              placeholder="e.g., 6:30 AM before breakfast"
              className="min-h-10 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
            />
          ) : null}

          {isEdit ? (
            <label className="flex flex-wrap items-center gap-2 border-t border-border-subtle pt-2.5 text-xs text-text-secondary">
              <span>Apply schedule change starting:</span>
              <input
                type="date"
                value={scheduleEffectiveFrom}
                onChange={(e) => setScheduleEffectiveFrom(e.target.value)}
                className="min-h-9 rounded-xl border border-border-strong bg-surface px-2.5 text-base text-text-primary sm:text-xs"
              />
            </label>
          ) : null}
        </div>

        {/* Tracking Method */}
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="flex flex-col gap-1.5 sm:col-span-1">
            <label htmlFor="hab-tracking" className="text-xs font-semibold text-text-secondary">
              Tracking method
            </label>
            <select
              id="hab-tracking"
              value={trackingMethod}
              onChange={(e) => setTrackingMethod(e.target.value as HabitTrackingMethod)}
              className="min-h-11 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary sm:text-sm"
            >
              {(Object.entries(HABIT_TRACKING_LABELS) as [HabitTrackingMethod, string][]).map(
                ([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ),
              )}
            </select>
          </div>

          {trackingMethod === 'quantity' || trackingMethod === 'duration' ? (
            <>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="hab-target-val" className="text-xs font-semibold text-text-secondary">
                  Target {trackingMethod === 'duration' ? '(minutes)' : 'amount'}
                </label>
                <input
                  id="hab-target-val"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="0.5"
                  value={targetValue}
                  onChange={(e) => setTargetValue(e.target.value)}
                  placeholder={trackingMethod === 'duration' ? '30' : '20'}
                  className="tabular-nums min-h-11 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary sm:text-sm"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="hab-target-unit" className="text-xs font-semibold text-text-secondary">
                  Unit
                </label>
                <input
                  id="hab-target-unit"
                  type="text"
                  value={targetUnit}
                  onChange={(e) => setTargetUnit(e.target.value)}
                  placeholder={trackingMethod === 'duration' ? 'minutes' : 'pages, litres, ₦'}
                  className="min-h-11 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
                />
              </div>
            </>
          ) : null}
        </div>

        {/* Progressive Disclosure for Optional Details */}
        <button
          type="button"
          onClick={() => setShowAdvanced((v) => !v)}
          className="pressable inline-flex cursor-pointer items-center justify-between rounded-xl bg-subtle px-3.5 py-2.5 text-xs font-semibold text-text-primary hover:bg-accent-soft"
        >
          <span>More options (dates, motivation, goal link, reminders, notes)</span>
          {showAdvanced ? (
            <ChevronUp className="h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
          )}
        </button>

        {showAdvanced ? (
          <div className="flex flex-col gap-3 rounded-2xl bg-subtle p-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="hab-start" className="text-xs font-semibold text-text-secondary">
                  Start date
                </label>
                <input
                  id="hab-start"
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="min-h-10 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary sm:text-sm"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="hab-end" className="text-xs font-semibold text-text-secondary">
                  End date (optional)
                </label>
                <input
                  id="hab-end"
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="min-h-10 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary sm:text-sm"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="hab-description" className="text-xs font-semibold text-text-secondary">
                Description
              </label>
              <input
                id="hab-description"
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="What does completing this habit look like?"
                className="min-h-10 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="hab-reason" className="text-xs font-semibold text-text-secondary">
                Why this habit matters
              </label>
              <input
                id="hab-reason"
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Optional motivation or cue…"
                className="min-h-10 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="hab-goal" className="text-xs font-semibold text-text-secondary">
                Link to Annual Goal (optional)
              </label>
              <select
                id="hab-goal"
                value={linkedGoalId}
                onChange={(e) => setLinkedGoalId(e.target.value)}
                className="min-h-10 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary sm:text-sm"
              >
                <option value="">None</option>
                {goals.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.title} ({g.year})
                  </option>
                ))}
              </select>
            </div>

            {/* Reminder Controls */}
            <div className="flex flex-col gap-2.5 rounded-xl bg-surface/70 p-3">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-text-primary">
                <input
                  type="checkbox"
                  checked={reminderEnabled}
                  onChange={(e) => void handleToggleReminder(e.target.checked)}
                  className="h-4 w-4 accent-[var(--accent)]"
                />
                <Bell className="h-3.5 w-3.5 text-accent-text" aria-hidden="true" />
                Enable habit reminder
              </label>

              {reminderEnabled ? (
                <div className="flex flex-col gap-2">
                  <label className="inline-flex items-center gap-2 text-xs text-text-secondary">
                    <span>Time:</span>
                    <input
                      type="time"
                      value={reminderTime}
                      onChange={(e) => setReminderTime(e.target.value)}
                      className="min-h-9 rounded-xl border border-border-strong bg-surface px-2.5 text-base text-text-primary sm:text-xs"
                    />
                  </label>
                  <div className="flex flex-wrap gap-1">
                    {DAY_OF_WEEK_SHORT.map((label, idx) => (
                      <button
                        key={label}
                        type="button"
                        onClick={() => toggleDay(reminderDays, idx, setReminderDays)}
                        aria-pressed={reminderDays.includes(idx)}
                        className={`pressable min-h-8 min-w-10 cursor-pointer rounded-lg border px-2 text-[11px] font-semibold ${
                          reminderDays.includes(idx)
                            ? 'border-accent bg-accent-soft text-accent-text'
                            : 'border-border-subtle bg-surface text-text-muted'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}

              {permMessage ? (
                <p className="text-[11px] leading-relaxed text-text-secondary">{permMessage}</p>
              ) : null}
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="hab-notes" className="text-xs font-semibold text-text-secondary">
                Notes
              </label>
              <textarea
                id="hab-notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Tips, setup cues, or reflections…"
                className="rounded-xl border border-border-strong bg-surface px-3 py-2 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
              />
            </div>
          </div>
        ) : null}

        <div className="flex flex-wrap justify-end gap-2.5 border-t border-border-subtle pt-4">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="pressable min-h-10 cursor-pointer rounded-xl border border-border-strong bg-subtle px-4 text-sm font-medium text-text-primary hover:bg-accent-soft"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy}
            className="pressable min-h-10 cursor-pointer rounded-xl bg-accent px-5 text-sm font-semibold text-accent-ink hover:bg-accent-hover disabled:opacity-60"
          >
            {busy ? 'Saving…' : isEdit ? 'Save changes' : 'Create habit'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}