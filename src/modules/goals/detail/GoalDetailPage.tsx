import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRightCircle,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  Flag,
  Layers,
  Link2,
  Pencil,
  Plus,
  Save,
  Square,
  Trash2,
  Unlink,
} from 'lucide-react';
import {
  GOAL_HEALTH_LABELS,
  GOAL_PRIORITY_LABELS,
  GOAL_STATUS_LABELS,
  MILESTONE_STATUS_LABELS,
  MONTH_LABELS,
  OBJECTIVE_STATUS_LABELS,
  PROGRESS_MODE_LABELS,
  QUARTER_LABELS,
} from '../constants';
import { formatShortDate } from '../dates';
import {
  GOAL_HEALTH_BADGE_CLASS,
  GOAL_PRIORITY_BADGE_CLASS,
  GOAL_STATUS_BADGE_CLASS,
} from '../goalStyles';
import { computeGoalProgress, computeObjectiveProgress } from '../progress';
import { goalsRepository } from '../repository';
import { useAnnualGoals } from '../useAnnualGoals';
import { AnnualGoalsNav } from '../components/AnnualGoalsNav';
import { ProgressDonut } from '../components/ProgressVisuals';
import { GoalFormModal, type GoalFormValues } from '../goalsList/GoalFormModal';
import { MilestoneFormModal, type MilestoneFormValues } from './MilestoneFormModal';
import { ObjectiveFormModal, type ObjectiveFormValues } from './ObjectiveFormModal';
import { TaskFormModal, type TaskFormValues } from './TaskFormModal';
import { ConfirmDialog } from '@/modules/content/components/ConfirmDialog';
import { TaxonomyManagerModal } from '@/modules/content/components/TaxonomyManagerModal';
import type { GoalMilestone, GoalObjective, ObjectiveLevel, TaskItem } from '../types';

function formatObjectivePeriod(obj: GoalObjective): string {
  if (obj.level === 'quarterly' && obj.quarter) return QUARTER_LABELS[obj.quarter];
  if (obj.level === 'monthly' && obj.month) return `${MONTH_LABELS[obj.month - 1]} ${obj.year}`;
  if (obj.level === 'weekly' && obj.weekStart) return `Week of ${formatShortDate(obj.weekStart)}`;
  return `${obj.year}`;
}

export function GoalDetailPage() {
  const { goalId } = useParams<{ goalId: string }>();
  const navigate = useNavigate();
  const { snapshot, loading, refresh } = useAnnualGoals();

  const [expandedObjIds, setExpandedObjIds] = useState<Record<string, boolean>>({});
  const [notesDraft, setNotesDraft] = useState('');
  const [savingNotes, setSavingNotes] = useState(false);

  const [goalFormOpen, setGoalFormOpen] = useState(false);
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const [deletingGoal, setDeletingGoal] = useState(false);

  const [objModalOpen, setObjModalOpen] = useState(false);
  const [editingObj, setEditingObj] = useState<GoalObjective | null>(null);
  const [defaultObjLevel, setDefaultObjLevel] = useState<ObjectiveLevel>('quarterly');
  const [defaultObjParentId, setDefaultObjParentId] = useState<string | null>(null);
  const [deletingObj, setDeletingObj] = useState<GoalObjective | null>(null);

  const [msModalOpen, setMsModalOpen] = useState(false);
  const [editingMs, setEditingMs] = useState<GoalMilestone | null>(null);
  const [deletingMs, setDeletingMs] = useState<GoalMilestone | null>(null);

  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskItem | null>(null);
  const [defaultTaskObjId, setDefaultTaskObjId] = useState<string | null>(null);
  const [deletingTask, setDeletingTask] = useState<TaskItem | null>(null);

  const [feedback, setFeedback] = useState<string | null>(null);

  const goal = useMemo(
    () => snapshot.goals.find((g) => g.id === goalId) ?? null,
    [snapshot.goals, goalId],
  );

  useEffect(() => {
    setNotesDraft(goal?.notes ?? '');
  }, [goal?.id, goal?.notes]);

  const goalObjectives = useMemo(
    () => snapshot.objectives.filter((o) => o.goalId === goalId),
    [snapshot.objectives, goalId],
  );
  const objectiveById = useMemo(
    () => new Map(goalObjectives.map((o) => [o.id, o])),
    [goalObjectives],
  );

  const goalMilestones = useMemo(
    () =>
      snapshot.milestones
        .filter((m) => m.goalId === goalId)
        .sort((a, b) => (a.targetDate ?? '9999-99-99').localeCompare(b.targetDate ?? '9999-99-99')),
    [snapshot.milestones, goalId],
  );

  const goalTasks = useMemo(() => {
    const objIds = new Set(goalObjectives.map((o) => o.id));
    return snapshot.tasks
      .filter((t) => t.goalId === goalId || (t.objectiveId && objIds.has(t.objectiveId)))
      .sort((a, b) => Number(a.completed) - Number(b.completed));
  }, [snapshot.tasks, goalId, goalObjectives]);

  const unlinkableTasks = useMemo(
    () => snapshot.tasks.filter((t) => !t.goalId && !t.objectiveId),
    [snapshot.tasks],
  );

  const progressHistory = useMemo(
    () =>
      snapshot.progressHistory
        .filter((h) => h.goalId === goalId)
        .sort((a, b) => a.date.localeCompare(b.date)),
    [snapshot.progressHistory, goalId],
  );

  const progress = useMemo(
    () =>
      goal
        ? computeGoalProgress(goal, snapshot.objectives, snapshot.milestones, snapshot.tasks)
        : null,
    [goal, snapshot.objectives, snapshot.milestones, snapshot.tasks],
  );

  const categoryName = useMemo(() => {
    if (!goal?.categoryId) return 'Uncategorized';
    return snapshot.categories.find((c) => c.id === goal.categoryId)?.name ?? 'Other';
  }, [goal, snapshot.categories]);

  const rootObjectives = useMemo(
    () =>
      goalObjectives.filter(
        (obj) => !obj.parentObjectiveId || !objectiveById.has(obj.parentObjectiveId),
      ),
    [goalObjectives, objectiveById],
  );

  if (loading) {
    return (
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
        <AnnualGoalsNav />
        <div className="card-surface rounded-3xl p-8 text-sm text-text-secondary">
          Loading goal workspace…
        </div>
      </div>
    );
  }

  if (!goal || !progress) {
    return (
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-5">
        <AnnualGoalsNav />
        <div className="card-surface flex flex-col items-start gap-3 rounded-3xl p-8">
          <h1 className="text-xl font-semibold text-text-primary">Goal not found</h1>
          <p className="text-sm text-text-secondary">
            This goal may have been deleted or belongs to a different backup.
          </p>
          <Link
            to="/goals/list"
            className="pressable inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            Back to Goals
          </Link>
        </div>
      </div>
    );
  }

  const handleSaveGoal = async (values: GoalFormValues) => {
    await goalsRepository.updateGoal(goal.id, {
      title: values.title,
      description: values.description,
      year: values.year,
      categoryId: values.categoryId,
      why: values.why,
      successCriteria: values.successCriteria,
      expectedOutcome: values.expectedOutcome,
      targetDate: values.targetDate,
      priority: values.priority,
      status: values.status,
      healthOverride: values.healthOverride,
      progressMode: values.progressMode,
      manualProgress: values.manualProgress,
      notes: values.notes,
      referenceLinks: values.referenceLinks,
      attachments: values.attachments,
    });
    setFeedback('Saved goal changes.');
    await refresh();
  };

  const handleSaveObjective = async (values: ObjectiveFormValues) => {
    if (editingObj) {
      await goalsRepository.updateObjective(editingObj.id, values);
      setFeedback(`Updated objective "${values.title}".`);
    } else {
      await goalsRepository.createObjective({
        goalId: goal.id,
        year: goal.year,
        ...values,
      });
      setFeedback(`Added objective "${values.title}".`);
    }
    await refresh();
  };

  const handleCarryOver = async (obj: GoalObjective) => {
    const next = await goalsRepository.carryOverObjective(obj.id);
    if (next) {
      setFeedback(`Carried "${obj.title}" over to the next period.`);
      await refresh();
    }
  };

  const handleSaveMilestone = async (values: MilestoneFormValues) => {
    if (editingMs) {
      await goalsRepository.updateMilestone(editingMs.id, values);
      setFeedback(`Updated milestone "${values.title}".`);
    } else {
      await goalsRepository.createMilestone({
        ...values,
        year: goal.year,
      });
      setFeedback(`Added milestone "${values.title}".`);
    }
    await refresh();
  };

  const handleToggleMilestone = async (ms: GoalMilestone) => {
    await goalsRepository.updateMilestone(ms.id, {
      status: ms.status === 'completed' ? 'not_started' : 'completed',
    });
    await refresh();
  };

  const handleSaveTask = async (values: TaskFormValues) => {
    if (values.existingTaskId) {
      await goalsRepository.updateTask(values.existingTaskId, {
        title: values.title,
        description: values.description,
        goalId: goal.id,
        objectiveId: values.objectiveId,
        dueDate: values.dueDate,
        priority: values.priority,
        weight: values.weight,
        completed: values.completed,
      });
      setFeedback(`Saved task "${values.title}".`);
    } else {
      await goalsRepository.createTask({
        title: values.title,
        description: values.description,
        goalId: goal.id,
        objectiveId: values.objectiveId,
        dueDate: values.dueDate,
        priority: values.priority,
        weight: values.weight,
        completed: values.completed,
      });
      setFeedback(`Added linked task "${values.title}".`);
    }
    await refresh();
  };

  const handleUnlinkTask = async (task: TaskItem) => {
    await goalsRepository.updateTask(task.id, { goalId: null, objectiveId: null });
    setFeedback(`Unlinked "${task.title}" (kept as an ordinary task).`);
    await refresh();
  };

  const handleSaveNotes = async () => {
    setSavingNotes(true);
    try {
      await goalsRepository.updateGoal(goal.id, { notes: notesDraft });
      setFeedback('Saved goal notes.');
      await refresh();
    } finally {
      setSavingNotes(false);
    }
  };

  const renderObjectiveNode = (obj: GoalObjective, depth = 0) => {
    const children = goalObjectives.filter((child) => child.parentObjectiveId === obj.id);
    const directTasks = goalTasks.filter((t) => t.objectiveId === obj.id);
    const hasNested = children.length > 0 || directTasks.length > 0;
    const isExpanded = expandedObjIds[obj.id] ?? true;
    const objPct = computeObjectiveProgress(obj, goalObjectives, goalTasks);

    const nextChildLevel: ObjectiveLevel | null =
      obj.level === 'quarterly' ? 'monthly' : obj.level === 'monthly' ? 'weekly' : null;

    return (
      <li
        key={obj.id}
        className={`flex flex-col gap-2 rounded-2xl border border-border-subtle bg-subtle/90 p-3.5 ${
          depth > 0 ? 'ms-3 sm:ms-6' : ''
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex min-w-0 flex-1 items-start gap-2">
            <button
              type="button"
              onClick={() =>
                setExpandedObjIds((prev) => ({ ...prev, [obj.id]: !isExpanded }))
              }
              aria-label={isExpanded ? `Collapse ${obj.title}` : `Expand ${obj.title}`}
              className="mt-0.5 inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-text-secondary hover:bg-surface"
            >
              {hasNested ? (
                isExpanded ? (
                  <ChevronDown className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                ) : (
                  <ChevronRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                )
              ) : (
                <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden="true" />
              )}
            </button>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="rounded-md bg-surface px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-text-muted uppercase">
                  {obj.level}
                </span>
                <span className="text-xs font-medium text-text-secondary">
                  {formatObjectivePeriod(obj)}
                </span>
                <span className="rounded-full bg-surface px-2 py-0.5 text-[10px] font-semibold text-text-secondary">
                  {OBJECTIVE_STATUS_LABELS[obj.status]}
                </span>
                {obj.carriedOverFrom ? (
                  <span className="rounded-full bg-warning-bg px-2 py-0.5 text-[10px] font-semibold text-warning-text">
                    Carried from {obj.carriedOverFrom}
                  </span>
                ) : null}
              </div>

              <p className="mt-1 text-sm font-semibold text-text-primary">{obj.title}</p>

              {obj.dependsOnObjectiveIds.length > 0 ? (
                <p className="mt-1 text-[11px] text-text-muted">
                  Depends on:{' '}
                  {obj.dependsOnObjectiveIds
                    .map((depId) => objectiveById.get(depId)?.title)
                    .filter(Boolean)
                    .join(', ')}
                </p>
              ) : null}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <span className="tabular-nums rounded-lg bg-accent-soft px-2 py-0.5 text-xs font-semibold text-accent-text">
              {objPct}%
            </span>
            {obj.status !== 'completed' && obj.status !== 'carried_over' ? (
              <button
                type="button"
                onClick={() => void handleCarryOver(obj)}
                title="Carry over to next period"
                aria-label={`Carry over ${obj.title}`}
                className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-warning-bg hover:text-warning-text"
              >
                <ArrowRightCircle className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => {
                setEditingObj(obj);
                setObjModalOpen(true);
              }}
              aria-label={`Edit ${obj.title}`}
              className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-surface hover:text-text-primary"
            >
              <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setDeletingObj(obj)}
              aria-label={`Delete ${obj.title}`}
              className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-danger-bg hover:text-danger-text"
            >
              <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Inline add child objective or task */}
        <div className="flex flex-wrap gap-1.5 ps-8">
          {nextChildLevel ? (
            <button
              type="button"
              onClick={() => {
                setEditingObj(null);
                setDefaultObjLevel(nextChildLevel);
                setDefaultObjParentId(obj.id);
                setObjModalOpen(true);
              }}
              className="pressable inline-flex min-h-7 cursor-pointer items-center gap-1 rounded-lg bg-surface px-2.5 text-[11px] font-medium text-text-primary hover:bg-accent-soft"
            >
              <Plus className="h-3 w-3" strokeWidth={2} aria-hidden="true" />
              Add {nextChildLevel}
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => {
              setEditingTask(null);
              setDefaultTaskObjId(obj.id);
              setTaskModalOpen(true);
            }}
            className="pressable inline-flex min-h-7 cursor-pointer items-center gap-1 rounded-lg bg-surface px-2.5 text-[11px] font-medium text-text-primary hover:bg-accent-soft"
          >
            <Plus className="h-3 w-3" strokeWidth={2} aria-hidden="true" />
            Add task
          </button>
        </div>

        {isExpanded && hasNested ? (
          <div className="flex flex-col gap-2 pt-1">
            {directTasks.length > 0 ? (
              <ul className="ms-3 flex flex-col gap-1 sm:ms-8">
                {directTasks.map((task) => (
                  <li
                    key={task.id}
                    className="flex items-center justify-between gap-2 rounded-xl bg-surface px-3 py-1.5 text-xs"
                  >
                    <button
                      type="button"
                      onClick={() => void goalsRepository.toggleTaskCompletion(task.id).then(refresh)}
                      className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-start"
                    >
                      {task.completed ? (
                        <CheckSquare className="h-4 w-4 shrink-0 text-accent-text" strokeWidth={2} aria-hidden="true" />
                      ) : (
                        <Square className="h-4 w-4 shrink-0 text-text-muted" strokeWidth={1.75} aria-hidden="true" />
                      )}
                      <span
                        className={`truncate ${
                          task.completed ? 'text-text-muted line-through' : 'font-medium text-text-primary'
                        }`}
                      >
                        {task.title}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingTask(task);
                        setDefaultTaskObjId(task.objectiveId);
                        setTaskModalOpen(true);
                      }}
                      aria-label={`Edit task ${task.title}`}
                      className="cursor-pointer text-text-muted hover:text-text-primary"
                    >
                      <Pencil className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}

            {children.length > 0 ? (
              <ul className="flex flex-col gap-2">
                {children.map((child) => renderObjectiveNode(child, depth + 1))}
              </ul>
            ) : null}
          </div>
        ) : null}
      </li>
    );
  };

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          to="/goals/list"
          className="pressable inline-flex min-h-9 w-fit items-center gap-1.5 rounded-xl bg-subtle px-3 py-1.5 text-sm font-medium text-text-primary hover:bg-accent-soft hover:text-accent-text"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          Back to {goal.year} Goals
        </Link>
      </div>

      <AnnualGoalsNav />

      {feedback ? (
        <div
          role="status"
          aria-live="polite"
          className="card-surface flex items-center justify-between gap-3 rounded-2xl bg-success-bg px-4 py-3 text-sm font-medium text-success-text"
        >
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            {feedback}
          </span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="cursor-pointer text-xs font-semibold underline"
          >
            Dismiss
          </button>
        </div>
      ) : (
        <div role="status" aria-live="polite" className="sr-only" />
      )}

      {/* A. Goal Info + B. Progress Overview */}
      <header className="card-surface grid gap-6 rounded-3xl p-5 sm:p-7 lg:grid-cols-12">
        <div className="flex min-w-0 flex-col gap-4 lg:col-span-8">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="tabular-nums rounded-full bg-surface px-2.5 py-0.5 text-xs font-semibold text-text-primary">
              {goal.year}
            </span>
            <span className="rounded-full bg-surface px-2.5 py-0.5 text-xs font-medium text-text-secondary">
              {categoryName}
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${GOAL_PRIORITY_BADGE_CLASS[goal.priority]}`}
            >
              {GOAL_PRIORITY_LABELS[goal.priority]} priority
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${GOAL_STATUS_BADGE_CLASS[goal.status]}`}
            >
              {GOAL_STATUS_LABELS[goal.status]}
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${GOAL_HEALTH_BADGE_CLASS[progress.health]}`}
            >
              {GOAL_HEALTH_LABELS[progress.health]}
            </span>
          </div>

          <h1 className="text-balance text-2xl font-semibold tracking-tight text-text-primary sm:text-3xl">
            {goal.title}
          </h1>

          {goal.description ? (
            <p className="text-pretty max-w-[65ch] text-sm leading-relaxed text-text-secondary sm:text-base">
              {goal.description}
            </p>
          ) : null}

          {(goal.why || goal.successCriteria || goal.expectedOutcome) ? (
            <dl className="grid gap-3 sm:grid-cols-3">
              {goal.why ? (
                <div className="rounded-2xl bg-subtle p-3.5">
                  <dt className="text-[11px] font-semibold text-text-muted uppercase">Why</dt>
                  <dd className="mt-1 text-xs leading-relaxed text-text-primary">{goal.why}</dd>
                </div>
              ) : null}
              {goal.successCriteria ? (
                <div className="rounded-2xl bg-subtle p-3.5">
                  <dt className="text-[11px] font-semibold text-text-muted uppercase">
                    Success criteria
                  </dt>
                  <dd className="mt-1 text-xs leading-relaxed text-text-primary">
                    {goal.successCriteria}
                  </dd>
                </div>
              ) : null}
              {goal.expectedOutcome ? (
                <div className="rounded-2xl bg-subtle p-3.5">
                  <dt className="text-[11px] font-semibold text-text-muted uppercase">
                    Expected outcome
                  </dt>
                  <dd className="mt-1 text-xs leading-relaxed text-text-primary">
                    {goal.expectedOutcome}
                  </dd>
                </div>
              ) : null}
            </dl>
          ) : null}

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setGoalFormOpen(true)}
              className="pressable inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-accent-soft px-3.5 text-xs font-semibold text-accent-text hover:opacity-90"
            >
              <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              Edit goal
            </button>
            <button
              type="button"
              onClick={() => setDeletingGoal(true)}
              className="pressable inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-danger-bg px-3.5 text-xs font-semibold text-danger-text hover:opacity-90"
            >
              <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              Delete goal
            </button>
          </div>
        </div>

        {/* Progress Ring & Calculation Summary */}
        <div className="flex flex-col items-center justify-center gap-4 rounded-2xl bg-subtle p-5 lg:col-span-4">
          <ProgressDonut
            percentage={progress.percentage}
            label={`${goal.title} progress`}
            sublabel="complete"
            size={136}
          />
          <div className="text-center">
            <p className="text-xs font-semibold text-text-primary">
              {PROGRESS_MODE_LABELS[goal.progressMode]}
            </p>
            {goal.targetDate ? (
              <p className="tabular-nums mt-0.5 text-xs text-text-secondary">
                Target: {formatShortDate(goal.targetDate)}
              </p>
            ) : null}
          </div>
          <dl className="grid w-full grid-cols-3 gap-2 text-center text-xs">
            <div className="rounded-xl bg-surface p-2">
              <dt className="text-[10px] font-medium text-text-muted">Objectives</dt>
              <dd className="tabular-nums font-semibold text-text-primary">
                {progress.completedObjectives}/{progress.totalObjectives}
              </dd>
            </div>
            <div className="rounded-xl bg-surface p-2">
              <dt className="text-[10px] font-medium text-text-muted">Milestones</dt>
              <dd className="tabular-nums font-semibold text-text-primary">
                {progress.completedMilestones}/{progress.totalMilestones}
              </dd>
            </div>
            <div className="rounded-xl bg-surface p-2">
              <dt className="text-[10px] font-medium text-text-muted">Tasks</dt>
              <dd className="tabular-nums font-semibold text-text-primary">
                {progress.completedTasks}/{progress.totalTasks}
              </dd>
            </div>
          </dl>
        </div>
      </header>

      {/* C. Flexible Goal Breakdown Hierarchy */}
      <section aria-labelledby="hierarchy-heading" className="card-surface flex flex-col gap-4 rounded-3xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Layers className="h-5 w-5 text-accent-text" strokeWidth={1.75} aria-hidden="true" />
            <div>
              <h2 id="hierarchy-heading" className="text-base font-semibold text-text-primary">
                Goal breakdown
              </h2>
              <p className="text-xs text-text-secondary">
                Quarterly → Monthly → Weekly objectives → Linked daily tasks.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(['quarterly', 'monthly', 'weekly'] as ObjectiveLevel[]).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => {
                  setEditingObj(null);
                  setDefaultObjLevel(lvl);
                  setDefaultObjParentId(null);
                  setObjModalOpen(true);
                }}
                className="pressable inline-flex min-h-9 cursor-pointer items-center gap-1 rounded-xl bg-subtle px-3 text-xs font-semibold text-text-primary hover:bg-accent-soft"
              >
                <Plus className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                {lvl === 'quarterly' ? 'Quarter' : lvl === 'monthly' ? 'Month' : 'Week'}
              </button>
            ))}
          </div>
        </div>

        {rootObjectives.length === 0 ? (
          <div className="rounded-2xl bg-subtle p-5 text-sm text-text-secondary">
            No objectives added yet. Start with whichever level makes sense — you do not need to
            fill out all three levels.
          </div>
        ) : (
          <ul className="flex flex-col gap-2.5">
            {rootObjectives.map((obj) => renderObjectiveNode(obj, 0))}
          </ul>
        )}
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* D. Milestones */}
        <section aria-labelledby="goal-milestones-heading" className="card-surface flex flex-col gap-4 rounded-3xl p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Flag className="h-4.5 w-4.5 text-accent-text" strokeWidth={1.75} aria-hidden="true" />
              <h2 id="goal-milestones-heading" className="text-base font-semibold text-text-primary">
                Milestones
              </h2>
            </div>
            <button
              type="button"
              onClick={() => {
                setEditingMs(null);
                setMsModalOpen(true);
              }}
              className="pressable inline-flex min-h-9 cursor-pointer items-center gap-1 rounded-xl bg-accent-soft px-3 text-xs font-semibold text-accent-text"
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
              Add milestone
            </button>
          </div>

          {goalMilestones.length === 0 ? (
            <p className="rounded-2xl bg-subtle p-4 text-sm text-text-secondary">
              No milestones yet. Add checkpoints to track major steps.
            </p>
          ) : (
            <ul className="flex flex-col gap-2">
              {goalMilestones.map((ms) => {
                const done = ms.status === 'completed';
                return (
                  <li
                    key={ms.id}
                    className="flex items-center justify-between gap-2 rounded-2xl bg-subtle px-3.5 py-2.5"
                  >
                    <button
                      type="button"
                      onClick={() => void handleToggleMilestone(ms)}
                      className="flex min-w-0 flex-1 cursor-pointer items-start gap-2.5 text-start"
                    >
                      {done ? (
                        <CheckSquare className="mt-0.5 h-4.5 w-4.5 shrink-0 text-accent-text" strokeWidth={2} aria-hidden="true" />
                      ) : (
                        <Square className="mt-0.5 h-4.5 w-4.5 shrink-0 text-text-muted" strokeWidth={1.75} aria-hidden="true" />
                      )}
                      <div className="min-w-0">
                        <p
                          className={`truncate text-sm ${
                            done ? 'text-text-muted line-through' : 'font-semibold text-text-primary'
                          }`}
                        >
                          {ms.title}
                        </p>
                        <p className="tabular-nums text-xs text-text-muted">
                          {MILESTONE_STATUS_LABELS[ms.status]}
                          {ms.targetDate ? ` · Due ${formatShortDate(ms.targetDate)}` : ''}
                          {ms.weight !== 1 ? ` · Weight ${ms.weight}` : ''}
                        </p>
                      </div>
                    </button>

                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingMs(ms);
                          setMsModalOpen(true);
                        }}
                        aria-label={`Edit milestone ${ms.title}`}
                        className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-surface"
                      >
                        <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingMs(ms)}
                        aria-label={`Delete milestone ${ms.title}`}
                        className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-danger-bg hover:text-danger-text"
                      >
                        <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* E. Related Tasks */}
        <section aria-labelledby="goal-tasks-heading" className="card-surface flex flex-col gap-4 rounded-3xl p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <h2 id="goal-tasks-heading" className="text-base font-semibold text-text-primary">
              Linked tasks
            </h2>
            <button
              type="button"
              onClick={() => {
                setEditingTask(null);
                setDefaultTaskObjId(null);
                setTaskModalOpen(true);
              }}
              className="pressable inline-flex min-h-9 cursor-pointer items-center gap-1 rounded-xl bg-accent-soft px-3 text-xs font-semibold text-accent-text"
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
              Add / link task
            </button>
          </div>

          {goalTasks.length === 0 ? (
            <p className="rounded-2xl bg-subtle p-4 text-sm text-text-secondary">
              No tasks linked to this goal yet. Checking off linked tasks updates progress
              automatically.
            </p>
          ) : (
            <ul className="flex flex-col gap-2">
              {goalTasks.map((task) => (
                <li
                  key={task.id}
                  className="flex items-center justify-between gap-2 rounded-2xl bg-subtle px-3.5 py-2.5"
                >
                  <button
                    type="button"
                    onClick={() => void goalsRepository.toggleTaskCompletion(task.id).then(refresh)}
                    className="flex min-w-0 flex-1 cursor-pointer items-start gap-2.5 text-start"
                  >
                    {task.completed ? (
                      <CheckSquare className="mt-0.5 h-4.5 w-4.5 shrink-0 text-accent-text" strokeWidth={2} aria-hidden="true" />
                    ) : (
                      <Square className="mt-0.5 h-4.5 w-4.5 shrink-0 text-text-muted" strokeWidth={1.75} aria-hidden="true" />
                    )}
                    <div className="min-w-0">
                      <p
                        className={`truncate text-sm ${
                          task.completed
                            ? 'text-text-muted line-through'
                            : 'font-semibold text-text-primary'
                        }`}
                      >
                        {task.title}
                      </p>
                      <p className="tabular-nums text-xs text-text-muted">
                        {[
                          task.objectiveId ? objectiveById.get(task.objectiveId)?.title : null,
                          task.dueDate ? `Due ${formatShortDate(task.dueDate)}` : null,
                          task.weight !== 1 ? `Weight ${task.weight}` : null,
                        ]
                          .filter(Boolean)
                          .join(' · ') || 'Linked to annual goal'}
                      </p>
                    </div>
                  </button>

                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingTask(task);
                        setDefaultTaskObjId(task.objectiveId);
                        setTaskModalOpen(true);
                      }}
                      aria-label={`Edit task ${task.title}`}
                      className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-surface"
                    >
                      <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleUnlinkTask(task)}
                      title="Unlink from goal"
                      aria-label={`Unlink task ${task.title}`}
                      className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-surface"
                    >
                      <Unlink className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeletingTask(task)}
                      aria-label={`Delete task ${task.title}`}
                      className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-danger-bg hover:text-danger-text"
                    >
                      <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Progress History + Links & Attachments + Notes */}
      <div className="grid gap-4 lg:grid-cols-12">
        <section
          aria-labelledby="goal-notes-heading"
          className="card-surface flex flex-col gap-3 rounded-3xl p-5 sm:p-6 lg:col-span-7"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 id="goal-notes-heading" className="text-base font-semibold text-text-primary">
              Notes & reflections
            </h2>
            <button
              type="button"
              disabled={savingNotes}
              onClick={() => void handleSaveNotes()}
              className="pressable inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-accent px-3.5 text-xs font-semibold text-accent-ink hover:bg-accent-hover disabled:opacity-60"
            >
              <Save className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              {savingNotes ? 'Saving…' : 'Save notes'}
            </button>
          </div>
          <textarea
            rows={5}
            value={notesDraft}
            onChange={(e) => setNotesDraft(e.target.value)}
            aria-label="Goal notes and reflections"
            placeholder="Document progress notes, challenges, lessons learned, or changes in direction…"
            className="rounded-xl border border-border-subtle bg-surface px-3.5 py-2.5 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
          />

          {goal.referenceLinks.length > 0 ? (
            <ul className="flex flex-wrap gap-2 pt-1">
              {goal.referenceLinks.map((url) => (
                <li key={url}>
                  <a
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex max-w-[20rem] items-center gap-1.5 rounded-xl bg-subtle px-3 py-1.5 text-xs font-medium text-accent-text hover:bg-accent-soft"
                  >
                    <Link2 className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    <span className="truncate">{url}</span>
                  </a>
                </li>
              ))}
            </ul>
          ) : null}

          {goal.attachments.length > 0 ? (
            <ul className="grid grid-cols-2 gap-2.5 pt-1 sm:grid-cols-3">
              {goal.attachments.map((att) => (
                <li key={att.id} className="overflow-hidden rounded-xl border border-border-subtle bg-subtle">
                  <img src={att.dataUrl} alt={att.name} className="h-24 w-full object-cover" />
                  <p className="truncate px-2 py-1 text-[11px] text-text-secondary">{att.name}</p>
                </li>
              ))}
            </ul>
          ) : null}
        </section>

        <section
          aria-labelledby="progress-history-heading"
          className="card-surface flex flex-col gap-3 rounded-3xl p-5 sm:p-6 lg:col-span-5"
        >
          <h2 id="progress-history-heading" className="text-base font-semibold text-text-primary">
            Progress history
          </h2>
          {progressHistory.length === 0 ? (
            <p className="rounded-2xl bg-subtle p-4 text-sm text-text-secondary">
              Progress snapshots are recorded automatically as you update this goal.
            </p>
          ) : (
            <ul className="flex flex-col gap-2">
              {[...progressHistory].reverse().slice(0, 8).map((snap) => (
                <li key={snap.id} className="flex items-center gap-3">
                  <span className="tabular-nums w-24 shrink-0 text-xs text-text-secondary">
                    {formatShortDate(snap.date)}
                  </span>
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-subtle" aria-hidden="true">
                    <div
                      className="h-full rounded-full bg-accent"
                      style={{ width: `${snap.progress === 0 ? 0 : Math.max(4, snap.progress)}%` }}
                    />
                  </div>
                  <span className="tabular-nums w-10 shrink-0 text-end text-xs font-semibold text-text-primary">
                    {snap.progress}%
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Modals */}
      <GoalFormModal
        open={goalFormOpen}
        onClose={() => setGoalFormOpen(false)}
        existingGoal={goal}
        defaultYear={goal.year}
        categories={snapshot.categories}
        onSave={handleSaveGoal}
        onOpenCategories={() => setCategoriesOpen(true)}
      />

      <TaxonomyManagerModal
        open={categoriesOpen}
        onClose={() => setCategoriesOpen(false)}
        title="Manage goal categories"
        description="Customize the categories available across all years."
        singularLabel="Category"
        items={snapshot.categories}
        onCreate={async (name) => {
          await goalsRepository.createCategory(name);
          await refresh();
        }}
        onRename={async (id, name) => {
          await goalsRepository.updateCategory(id, name);
          await refresh();
        }}
        onDelete={async (id) => {
          await goalsRepository.deleteCategory(id);
          await refresh();
        }}
      />

      <ObjectiveFormModal
        open={objModalOpen}
        onClose={() => {
          setObjModalOpen(false);
          setEditingObj(null);
        }}
        existingObjective={editingObj}
        defaultLevel={defaultObjLevel}
        defaultParentId={defaultObjParentId}
        goalYear={goal.year}
        siblingObjectives={goalObjectives}
        onSave={handleSaveObjective}
      />

      <MilestoneFormModal
        open={msModalOpen}
        onClose={() => {
          setMsModalOpen(false);
          setEditingMs(null);
        }}
        existingMilestone={editingMs}
        goals={snapshot.goals.filter((g) => g.year === goal.year)}
        objectives={snapshot.objectives}
        defaultGoalId={goal.id}
        onSave={handleSaveMilestone}
      />

      <TaskFormModal
        open={taskModalOpen}
        onClose={() => {
          setTaskModalOpen(false);
          setEditingTask(null);
        }}
        existingTask={editingTask}
        defaultObjectiveId={defaultTaskObjId}
        objectives={goalObjectives}
        unlinkableTasks={unlinkableTasks}
        onSave={handleSaveTask}
      />

      <ConfirmDialog
        open={deletingGoal}
        onClose={() => setDeletingGoal(false)}
        onConfirm={async () => {
          await goalsRepository.deleteGoal(goal.id);
          navigate('/goals/list', { replace: true });
        }}
        title="Delete annual goal?"
        description={`"${goal.title}" and its objectives and milestones will be removed. Linked tasks stay safely saved as ordinary tasks.`}
        confirmLabel="Delete goal"
      />

      <ConfirmDialog
        open={Boolean(deletingObj)}
        onClose={() => setDeletingObj(null)}
        onConfirm={async () => {
          if (!deletingObj) return;
          await goalsRepository.deleteObjective(deletingObj.id);
          setDeletingObj(null);
          setFeedback('Deleted objective.');
          await refresh();
        }}
        title="Delete objective?"
        description={`"${deletingObj?.title ?? ''}" will be removed. Any child objectives, milestones, or tasks stay safely attached to the parent goal.`}
        confirmLabel="Delete objective"
      />

      <ConfirmDialog
        open={Boolean(deletingMs)}
        onClose={() => setDeletingMs(null)}
        onConfirm={async () => {
          if (!deletingMs) return;
          await goalsRepository.deleteMilestone(deletingMs.id);
          setDeletingMs(null);
          setFeedback('Deleted milestone.');
          await refresh();
        }}
        title="Delete milestone?"
        description={`"${deletingMs?.title ?? ''}" will be removed and goal progress will recalculate automatically.`}
        confirmLabel="Delete milestone"
      />

      <ConfirmDialog
        open={Boolean(deletingTask)}
        onClose={() => setDeletingTask(null)}
        onConfirm={async () => {
          if (!deletingTask) return;
          await goalsRepository.deleteTask(deletingTask.id);
          setDeletingTask(null);
          setFeedback('Deleted task and recalculated goal progress.');
          await refresh();
        }}
        title="Delete task?"
        description={`"${deletingTask?.title ?? ''}" will be permanently deleted and goal progress will recalculate automatically.`}
        confirmLabel="Delete task"
      />
    </div>
  );
}
