import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRightCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ListTodo,
  Pencil,
  Plus,
  Save,
  Trash2,
} from 'lucide-react';
import { BUILT_IN_FORMATS, PRODUCTION_STAGES } from '../constants';
import {
  addDaysIso,
  formatShortDate,
  formatWeekRange,
  getWeekStartIso,
  parseIsoDate,
} from '../dates';
import { getPlatformDotClass, getPriorityBadgeClass } from '../platformStyles';
import { contentRepository, createEmptyWeeklyReview } from '../repository';
import { useContentWorkspace } from '../useContentWorkspace';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { PlannedItemModal, type PlannedItemFormResult } from './PlannedItemModal';
import type { ContentItem, ProductionStage, WeeklyContentTarget, WeeklyReview } from '../types';

export function WeeklyPlannerPage() {
  const { snapshot, loading, refresh } = useContentWorkspace();
  const currentWeekIso = getWeekStartIso();

  const [weekStart, setWeekStart] = useState<string>(currentWeekIso);
  const weekEnd = addDaysIso(weekStart, 6);

  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ContentItem | null>(null);
  const [deletingItem, setDeletingItem] = useState<ContentItem | null>(null);

  // Target composer state
  const [targetLabel, setTargetLabel] = useState('');
  const [targetFormat, setTargetFormat] = useState('');
  const [targetCategoryId, setTargetCategoryId] = useState('');
  const [targetCount, setTargetCount] = useState('2');

  // Review editor state
  const [reviewDraft, setReviewDraft] = useState<WeeklyReview>(createEmptyWeeklyReview);
  const [savingReview, setSavingReview] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const currentPlan = useMemo(
    () => snapshot.weeklyPlans.find((plan) => plan.weekStart === weekStart) ?? null,
    [snapshot.weeklyPlans, weekStart],
  );

  useEffect(() => {
    setReviewDraft(currentPlan?.review ?? createEmptyWeeklyReview());
  }, [currentPlan, weekStart]);

  const activeItems = useMemo(
    () => snapshot.items.filter((item) => !item.archivedAt),
    [snapshot.items],
  );

  const weekItems = useMemo(
    () =>
      activeItems
        .filter(
          (item) =>
            item.plannedWeekStart === weekStart ||
            (item.publicationDate !== null &&
              item.publicationDate >= weekStart &&
              item.publicationDate <= weekEnd),
        )
        .sort((a, b) => {
          const weight = { high: 0, medium: 1, low: 2 };
          if (weight[a.priority] !== weight[b.priority]) {
            return weight[a.priority] - weight[b.priority];
          }
          return (a.publicationDate ?? '9999-99-99').localeCompare(
            b.publicationDate ?? '9999-99-99',
          );
        }),
    [activeItems, weekStart, weekEnd],
  );

  const carriedOverItems = useMemo(
    () =>
      activeItems.filter(
        (item) =>
          item.plannedWeekStart !== null &&
          item.plannedWeekStart < weekStart &&
          item.productionStage !== 'published',
      ),
    [activeItems, weekStart],
  );

  const availableIdeasToLink = useMemo(
    () =>
      activeItems.filter(
        (item) => item.plannedWeekStart !== weekStart && item.productionStage !== 'published',
      ),
    [activeItems, weekStart],
  );

  const weekStats = useMemo(() => {
    const completed = weekItems.filter(
      (i) => i.productionStage === 'ready_to_publish' || i.productionStage === 'published',
    ).length;
    const published = weekItems.filter((i) => i.productionStage === 'published').length;
    const outstanding = weekItems.filter(
      (i) => i.productionStage !== 'ready_to_publish' && i.productionStage !== 'published',
    ).length;
    return {
      planned: weekItems.length,
      completed,
      published,
      outstanding,
      carriedOver: carriedOverItems.length,
    };
  }, [weekItems, carriedOverItems]);

  const targets = currentPlan?.targets ?? [];

  const getTargetProgress = (target: WeeklyContentTarget): number => {
    return weekItems.filter((item) => {
      const done =
        item.productionStage === 'ready_to_publish' || item.productionStage === 'published';
      if (!done) return false;
      if (target.format && item.format !== target.format) return false;
      if (target.categoryId && item.categoryId !== target.categoryId) return false;
      return true;
    }).length;
  };

  const allFormats = useMemo(() => {
    const custom = snapshot.customOptions
      .filter((opt) => opt.kind === 'format')
      .map((opt) => opt.label);
    return Array.from(new Set([...BUILT_IN_FORMATS, ...custom]));
  }, [snapshot.customOptions]);

  const handleSavePlannedItem = async (values: PlannedItemFormResult) => {
    const resolvedWeek = values.publicationDate
      ? getWeekStartIso(parseIsoDate(values.publicationDate))
      : weekStart;

    if (values.linkedItemId) {
      await contentRepository.updateItem(values.linkedItemId, {
        title: values.title,
        platform: values.platform,
        format: values.format,
        objective: values.objective,
        plannedCreationDate: values.plannedCreationDate,
        publicationDate: values.publicationDate,
        plannedWeekStart: resolvedWeek,
        inCalendar: Boolean(values.publicationDate),
        priority: values.priority,
        productionStage: values.productionStage,
        notes: values.notes,
        ideaStatus: values.productionStage === 'published' ? 'published' : 'planned',
        publishedAt:
          values.productionStage === 'published' ? new Date().toISOString() : undefined,
      });
      setFeedback(`Updated "${values.title}" (synced with calendar).`);
    } else {
      await contentRepository.createItem({
        title: values.title,
        platform: values.platform,
        format: values.format,
        objective: values.objective,
        plannedCreationDate: values.plannedCreationDate,
        publicationDate: values.publicationDate,
        plannedWeekStart: resolvedWeek,
        inIdeasBank: true,
        inCalendar: Boolean(values.publicationDate),
        priority: values.priority,
        productionStage: values.productionStage,
        notes: values.notes,
        ideaStatus: values.productionStage === 'published' ? 'published' : 'planned',
        publishedAt: values.productionStage === 'published' ? new Date().toISOString() : null,
      });
      setFeedback(`Planned "${values.title}".`);
    }
    await refresh();
  };

  const handleStageChange = async (item: ContentItem, nextStage: ProductionStage) => {
    await contentRepository.updateItem(item.id, {
      productionStage: nextStage,
      ideaStatus: nextStage === 'published' ? 'published' : item.ideaStatus,
      publishedAt:
        nextStage === 'published' ? item.publishedAt ?? new Date().toISOString() : item.publishedAt,
    });
    await refresh();
  };

  const handlePullIntoWeek = async (item: ContentItem) => {
    await contentRepository.updateItem(item.id, { plannedWeekStart: weekStart });
    setFeedback(`Moved "${item.title}" into this week.`);
    await refresh();
  };

  const handleAddTarget = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = targetLabel.trim();
    const count = Math.max(1, Number(targetCount) || 1);
    if (!trimmed) return;

    const nextTarget: WeeklyContentTarget = {
      id: `tgt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      label: trimmed,
      format: targetFormat || null,
      categoryId: targetCategoryId || null,
      targetCount: count,
    };

    await contentRepository.saveWeeklyPlan(weekStart, {
      targets: [...targets, nextTarget],
    });
    setTargetLabel('');
    setTargetFormat('');
    setTargetCategoryId('');
    setTargetCount('2');
    setFeedback(`Added target "${trimmed}".`);
    await refresh();
  };

  const handleDeleteTarget = async (targetId: string) => {
    await contentRepository.saveWeeklyPlan(weekStart, {
      targets: targets.filter((t) => t.id !== targetId),
    });
    await refresh();
  };

  const handleSaveReview = async (event: FormEvent) => {
    event.preventDefault();
    setSavingReview(true);
    try {
      await contentRepository.saveWeeklyPlan(weekStart, { review: reviewDraft });
      setFeedback(`Saved review for ${formatWeekRange(weekStart)}.`);
      await refresh();
    } finally {
      setSavingReview(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingItem) return;
    const title = deletingItem.title;
    await contentRepository.deleteItem(deletingItem.id);
    setDeletingItem(null);
    setFeedback(`Deleted "${title}".`);
    await refresh();
  };

  const pastWeeks = useMemo(
    () =>
      snapshot.weeklyPlans
        .filter((plan) => plan.weekStart !== weekStart)
        .sort((a, b) => b.weekStart.localeCompare(a.weekStart))
        .slice(0, 8),
    [snapshot.weeklyPlans, weekStart],
  );

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
      <Link
        to="/content"
        className="pressable inline-flex min-h-9 w-fit items-center gap-1.5 rounded-xl bg-subtle px-3 py-1.5 text-sm font-medium text-text-primary hover:bg-accent-soft hover:text-accent-text"
      >
        <ArrowLeft className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
        Content Creation Workspace
      </Link>

      {/* Header */}
      <header className="card-surface flex flex-col gap-4 rounded-3xl p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent-text">
              <ListTodo className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h1 className="text-balance text-2xl font-semibold tracking-tight text-text-primary sm:text-3xl">
                Weekly Planner
              </h1>
              <p className="text-pretty text-sm text-text-secondary sm:text-base">
                Plan each week, set custom output targets, stay synced with the Content Calendar,
                and capture weekly reflections.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setEditingItem(null);
              setItemModalOpen(true);
            }}
            className="pressable inline-flex min-h-10 shrink-0 cursor-pointer items-center justify-center gap-1.5 self-start rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink hover:bg-accent-hover sm:self-auto"
          >
            <Plus className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
            Plan content
          </button>
        </div>

        {/* Week Navigation */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle pt-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center rounded-xl bg-subtle p-1">
              <button
                type="button"
                onClick={() => setWeekStart(addDaysIso(weekStart, -7))}
                aria-label="Previous week"
                className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-surface hover:text-text-primary"
              >
                <ChevronLeft className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setWeekStart(currentWeekIso)}
                className="pressable min-h-8 cursor-pointer rounded-lg px-2.5 text-xs font-semibold text-text-primary hover:bg-surface"
              >
                This week
              </button>
              <button
                type="button"
                onClick={() => setWeekStart(addDaysIso(weekStart, 7))}
                aria-label="Next week"
                className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-surface hover:text-text-primary"
              >
                <ChevronRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>
            <h2 className="tabular-nums text-base font-semibold text-text-primary">
              {formatWeekRange(weekStart)}
            </h2>
          </div>

          {pastWeeks.length > 0 ? (
            <select
              aria-label="Revisit another saved week"
              value=""
              onChange={(e) => {
                if (e.target.value) setWeekStart(e.target.value);
              }}
              className="min-h-9 rounded-xl border border-border-subtle bg-surface px-3 text-base text-text-primary sm:text-xs"
            >
              <option value="">Jump to saved week…</option>
              {pastWeeks.map((plan) => (
                <option key={plan.weekStart} value={plan.weekStart}>
                  {formatWeekRange(plan.weekStart)}
                </option>
              ))}
            </select>
          ) : null}
        </div>
      </header>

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

      {/* Weekly Progress Overview */}
      <section aria-label="Weekly progress overview">
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {[
            { label: 'Planned', value: weekStats.planned },
            { label: 'Completed', value: weekStats.completed },
            { label: 'Published', value: weekStats.published },
            { label: 'Outstanding', value: weekStats.outstanding },
            { label: 'Carried over', value: weekStats.carriedOver },
          ].map((stat) => (
            <li key={stat.label} className="card-surface rounded-2xl p-4">
              <p className="text-xs font-medium text-text-secondary">{stat.label}</p>
              <p className="tabular-nums mt-1 text-2xl font-semibold text-text-primary">
                {loading ? '—' : stat.value}
              </p>
            </li>
          ))}
        </ul>
      </section>

      <div className="grid gap-4 lg:grid-cols-12">
        {/* Left: Planned Content + Carried Over */}
        <div className="flex flex-col gap-4 lg:col-span-7">
          <section aria-labelledby="planned-items-heading" className="card-surface flex flex-col gap-4 rounded-3xl p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <h2 id="planned-items-heading" className="text-base font-semibold text-text-primary">
                Planned content
              </h2>
              <Link
                to="/content/calendar"
                className="text-xs font-semibold text-accent-text hover:underline"
              >
                Open Calendar
              </Link>
            </div>

            {weekItems.length === 0 ? (
              <div className="flex flex-col items-start gap-2 rounded-2xl bg-subtle p-5">
                <p className="text-sm font-semibold text-text-primary">No content planned yet</p>
                <p className="text-sm text-text-secondary">
                  Add a new item or link an existing idea from your Ideas Bank.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setEditingItem(null);
                    setItemModalOpen(true);
                  }}
                  className="pressable mt-1 inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-accent-soft px-3.5 text-xs font-semibold text-accent-text hover:opacity-90"
                >
                  <Plus className="h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                  Plan first item
                </button>
              </div>
            ) : (
              <ul className="flex flex-col gap-2.5">
                {weekItems.map((item) => (
                  <li
                    key={item.id}
                    className="flex flex-col gap-3 rounded-2xl bg-subtle p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`h-2 w-2 shrink-0 rounded-full ${getPlatformDotClass(item.platform)}`}
                            aria-hidden="true"
                          />
                          <p className="text-sm font-semibold text-text-primary">{item.title}</p>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize ${getPriorityBadgeClass(item.priority)}`}
                          >
                            {item.priority}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-text-secondary">
                          {[
                            item.platform,
                            item.format,
                            item.plannedCreationDate
                              ? `Create ${formatShortDate(item.plannedCreationDate)}`
                              : null,
                            item.publicationDate
                              ? `Publish ${formatShortDate(item.publicationDate)}`
                              : 'Unscheduled date',
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                        {item.objective ? (
                          <p className="mt-1 text-xs text-text-muted">Objective: {item.objective}</p>
                        ) : null}
                      </div>

                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingItem(item);
                            setItemModalOpen(true);
                          }}
                          aria-label={`Edit ${item.title}`}
                          className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-surface hover:text-text-primary"
                        >
                          <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingItem(item)}
                          aria-label={`Delete ${item.title}`}
                          className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-danger-bg hover:text-danger-text"
                        >
                          <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 border-t border-border-subtle pt-2.5">
                      <label className="inline-flex items-center gap-2 text-xs text-text-secondary">
                        <span>Stage:</span>
                        <select
                          value={item.productionStage}
                          onChange={(e) =>
                            void handleStageChange(item, e.target.value as ProductionStage)
                          }
                          aria-label={`Production stage for ${item.title}`}
                          className="min-h-8 rounded-lg border border-border-subtle bg-surface px-2 text-base text-text-primary sm:text-xs"
                        >
                          {PRODUCTION_STAGES.map((stage) => (
                            <option key={stage.id} value={stage.id}>
                              {stage.label}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Carried Over */}
          {carriedOverItems.length > 0 ? (
            <section
              aria-labelledby="carried-over-heading"
              className="card-surface flex flex-col gap-3 rounded-3xl p-5 sm:p-6"
            >
              <h2 id="carried-over-heading" className="text-base font-semibold text-text-primary">
                Carried over from previous weeks
              </h2>
              <ul className="flex flex-col gap-2">
                {carriedOverItems.map((item) => (
                  <li
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-warning-bg/70 px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-text-primary">{item.title}</p>
                      <p className="text-xs text-text-secondary">
                        Originally planned for week of {formatShortDate(item.plannedWeekStart!)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handlePullIntoWeek(item)}
                      className="pressable inline-flex min-h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg bg-surface px-3 text-xs font-semibold text-text-primary hover:bg-accent-soft"
                    >
                      <ArrowRightCircle className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                      Move to this week
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>

        {/* Right: Custom Weekly Targets */}
        <section
          aria-labelledby="weekly-targets-heading"
          className="card-surface flex flex-col gap-4 rounded-3xl p-5 sm:p-6 lg:col-span-5"
        >
          <div>
            <h2 id="weekly-targets-heading" className="text-base font-semibold text-text-primary">
              Weekly content targets
            </h2>
            <p className="text-xs text-text-secondary">
              Set custom goals for this week and track completion automatically.
            </p>
          </div>

          {targets.length === 0 ? (
            <p className="rounded-xl bg-subtle p-4 text-sm text-text-secondary">
              No targets set for this week yet.
            </p>
          ) : (
            <ul className="flex flex-col gap-3">
              {targets.map((target) => {
                const done = getTargetProgress(target);
                const pct = Math.min(100, Math.round((done / Math.max(1, target.targetCount)) * 100));
                return (
                  <li key={target.id} className="flex flex-col gap-2 rounded-2xl bg-subtle p-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-text-primary">{target.label}</p>
                        <p className="tabular-nums text-xs text-text-secondary">
                          {done} of {target.targetCount} completed ({pct}%)
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleDeleteTarget(target.id)}
                        aria-label={`Remove target ${target.label}`}
                        className="pressable inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-danger-bg hover:text-danger-text"
                      >
                        <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                      </button>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-surface" aria-hidden="true">
                      <div
                        className="h-full rounded-full bg-accent transition-[width] duration-200 ease-[var(--ease-out)] motion-reduce:transition-none"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          <form onSubmit={(e) => void handleAddTarget(e)} className="flex flex-col gap-2.5 border-t border-border-subtle pt-4">
            <label htmlFor="new-target-label" className="text-xs font-semibold text-text-primary">
              Add target
            </label>
            <input
              id="new-target-label"
              type="text"
              value={targetLabel}
              onChange={(e) => setTargetLabel(e.target.value)}
              placeholder="e.g. Short-form videos"
              className="min-h-10 rounded-xl border border-border-subtle bg-surface px-3 text-base text-text-primary placeholder:text-text-muted sm:text-xs"
            />
            <div className="grid grid-cols-3 gap-2">
              <select
                aria-label="Target format filter"
                value={targetFormat}
                onChange={(e) => setTargetFormat(e.target.value)}
                className="min-h-9 rounded-lg border border-border-subtle bg-surface px-2 text-base text-text-primary sm:text-xs"
              >
                <option value="">Any format</option>
                {allFormats.map((fmt) => (
                  <option key={fmt} value={fmt}>
                    {fmt}
                  </option>
                ))}
              </select>

              <select
                aria-label="Target category filter"
                value={targetCategoryId}
                onChange={(e) => setTargetCategoryId(e.target.value)}
                className="min-h-9 rounded-lg border border-border-subtle bg-surface px-2 text-base text-text-primary sm:text-xs"
              >
                <option value="">Any category</option>
                {snapshot.categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>

              <input
                type="number"
                min={1}
                max={99}
                aria-label="Target count"
                value={targetCount}
                onChange={(e) => setTargetCount(e.target.value)}
                className="min-h-9 rounded-lg border border-border-subtle bg-surface px-2.5 text-base tabular-nums text-text-primary sm:text-xs"
              />
            </div>
            <button
              type="submit"
              disabled={!targetLabel.trim()}
              className="pressable inline-flex min-h-10 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-accent-soft px-4 text-xs font-semibold text-accent-text hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-55"
            >
              <Plus className="h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
              Add target
            </button>
          </form>
        </section>
      </div>

      {/* Weekly Review */}
      <section aria-labelledby="weekly-review-heading" className="card-surface rounded-3xl p-5 sm:p-6">
        <form onSubmit={(e) => void handleSaveReview(e)} className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 id="weekly-review-heading" className="text-base font-semibold text-text-primary">
                Weekly review
              </h2>
              <p className="text-xs text-text-secondary">
                Saved for {formatWeekRange(weekStart)}. Use the week switcher above to revisit past
                reviews.
              </p>
            </div>
            <button
              type="submit"
              disabled={savingReview}
              className="pressable inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Save className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              {savingReview ? 'Saving…' : 'Save review'}
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {(
              [
                ['accomplished', 'What I accomplished'],
                ['incomplete', 'What I did not complete'],
                ['performedWell', 'What performed well'],
                ['challenges', 'Challenges I encountered'],
                ['lessonsLearned', 'Lessons learned'],
                ['improveNextWeek', 'What I want to improve next week'],
              ] as const
            ).map(([key, label]) => (
              <div key={key} className="flex flex-col gap-1.5">
                <label htmlFor={`review-${key}`} className="text-sm font-medium text-text-primary">
                  {label}
                </label>
                <textarea
                  id={`review-${key}`}
                  rows={3}
                  value={reviewDraft[key]}
                  onChange={(e) =>
                    setReviewDraft((prev) => ({ ...prev, [key]: e.target.value }))
                  }
                  placeholder="Write your notes…"
                  className="rounded-xl border border-border-subtle bg-surface px-3.5 py-2.5 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
                />
              </div>
            ))}
          </div>
        </form>
      </section>

      <PlannedItemModal
        open={itemModalOpen}
        onClose={() => {
          setItemModalOpen(false);
          setEditingItem(null);
        }}
        existingItem={editingItem}
        availableIdeas={availableIdeasToLink}
        customOptions={snapshot.customOptions}
        defaultWeekStart={weekStart}
        onSave={handleSavePlannedItem}
      />

      <ConfirmDialog
        open={Boolean(deletingItem)}
        onClose={() => setDeletingItem(null)}
        onConfirm={() => void handleConfirmDelete()}
        title="Delete planned content?"
        description={`"${deletingItem?.title ?? ''}" will be permanently deleted from your workspace and calendar.`}
        confirmLabel="Delete item"
      />
    </div>
  );
}
