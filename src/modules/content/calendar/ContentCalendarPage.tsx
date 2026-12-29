import { useMemo, useState, type DragEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  CalendarDays,
  CalendarPlus,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { BUILT_IN_PLATFORMS, PRODUCTION_STAGES, PRODUCTION_STAGE_LABELS } from '../constants';
import {
  addDaysIso,
  formatDayHeader,
  formatMonthYear,
  formatShortDate,
  formatTimeDisplay,
  formatWeekRange,
  formatWeekdayShort,
  getMonthGridDates,
  getWeekDates,
  getWeekStartIso,
  parseIsoDate,
  pluralize,
  toIsoDate,
} from '../dates';
import { getPlatformDotClass } from '../platformStyles';
import { contentRepository } from '../repository';
import { useContentWorkspace } from '../useContentWorkspace';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { CalendarEntryModal, type CalendarEntryValues } from './CalendarEntryModal';
import type { ContentItem } from '../types';

type CalendarView = 'month' | 'week' | 'day';

const WEEKDAY_HEADERS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function ContentCalendarPage() {
  const { snapshot, loading, refresh } = useContentWorkspace();
  const todayIso = toIsoDate(new Date());

  const [view, setView] = useState<CalendarView>('month');
  const [selectedDate, setSelectedDate] = useState<string>(todayIso);
  const [platformFilter, setPlatformFilter] = useState('');
  const [stageFilter, setStageFilter] = useState('');
  const [showUnscheduled, setShowUnscheduled] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ContentItem | null>(null);
  const [defaultModalDate, setDefaultModalDate] = useState<string>(todayIso);
  const [deletingItem, setDeletingItem] = useState<ContentItem | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverDate, setDragOverDate] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const activeItems = useMemo(
    () => snapshot.items.filter((item) => !item.archivedAt),
    [snapshot.items],
  );

  const allPlatforms = useMemo(() => {
    const custom = snapshot.customOptions
      .filter((opt) => opt.kind === 'platform')
      .map((opt) => opt.label);
    const used = activeItems.map((i) => i.platform).filter((p): p is string => Boolean(p));
    return Array.from(new Set([...BUILT_IN_PLATFORMS, ...custom, ...used]));
  }, [snapshot.customOptions, activeItems]);

  const filteredItems = useMemo(() => {
    return activeItems.filter((item) => {
      if (platformFilter && item.platform !== platformFilter) return false;
      if (stageFilter && item.productionStage !== stageFilter) return false;
      return true;
    });
  }, [activeItems, platformFilter, stageFilter]);

  const scheduledByDate = useMemo(() => {
    const map = new Map<string, ContentItem[]>();
    for (const item of filteredItems) {
      if (!item.publicationDate) continue;
      const bucket = map.get(item.publicationDate) ?? [];
      bucket.push(item);
      map.set(item.publicationDate, bucket);
    }
    for (const list of map.values()) {
      list.sort((a, b) => (a.publicationTime ?? '99:99').localeCompare(b.publicationTime ?? '99:99'));
    }
    return map;
  }, [filteredItems]);

  const unscheduledItems = useMemo(
    () =>
      filteredItems
        .filter((item) => !item.publicationDate)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [filteredItems],
  );

  const selectedDateObj = parseIsoDate(selectedDate);
  const monthDates = getMonthGridDates(selectedDateObj.getFullYear(), selectedDateObj.getMonth());
  const weekStartIso = getWeekStartIso(selectedDateObj);
  const weekDates = getWeekDates(weekStartIso);

  const periodLabel =
    view === 'month'
      ? formatMonthYear(selectedDateObj.getFullYear(), selectedDateObj.getMonth())
      : view === 'week'
        ? formatWeekRange(weekStartIso)
        : formatDayHeader(selectedDate);

  const navigatePeriod = (direction: -1 | 1) => {
    if (view === 'month') {
      const next = new Date(
        selectedDateObj.getFullYear(),
        selectedDateObj.getMonth() + direction,
        1,
      );
      setSelectedDate(toIsoDate(next));
    } else if (view === 'week') {
      setSelectedDate(addDaysIso(selectedDate, direction * 7));
    } else {
      setSelectedDate(addDaysIso(selectedDate, direction));
    }
  };

  const openCreateForDate = (dateIso: string) => {
    setEditingItem(null);
    setDefaultModalDate(dateIso);
    setModalOpen(true);
  };

  const openEditItem = (item: ContentItem) => {
    setEditingItem(item);
    setDefaultModalDate(item.publicationDate ?? selectedDate);
    setModalOpen(true);
  };

  const handleSave = async (values: CalendarEntryValues) => {
    const resolvedWeek = values.publicationDate
      ? getWeekStartIso(parseIsoDate(values.publicationDate))
      : editingItem?.plannedWeekStart ?? null;

    if (editingItem) {
      await contentRepository.updateItem(editingItem.id, {
        ...values,
        plannedWeekStart: resolvedWeek,
        inCalendar: Boolean(values.publicationDate),
        ideaStatus:
          values.productionStage === 'published'
            ? 'published'
            : values.publicationDate &&
                ['raw', 'developing', 'ready'].includes(editingItem.ideaStatus)
              ? 'planned'
              : editingItem.ideaStatus,
        publishedAt:
          values.productionStage === 'published'
            ? editingItem.publishedAt ?? new Date().toISOString()
            : editingItem.publishedAt,
      });
      setFeedback(`Updated "${values.title}".`);
    } else {
      await contentRepository.createItem({
        ...values,
        plannedWeekStart: resolvedWeek,
        inIdeasBank: true,
        inCalendar: Boolean(values.publicationDate),
        ideaStatus:
          values.productionStage === 'published'
            ? 'published'
            : values.publicationDate
              ? 'planned'
              : 'raw',
        publishedAt: values.productionStage === 'published' ? new Date().toISOString() : null,
      });
      setFeedback(`Scheduled "${values.title}".`);
    }
    await refresh();
  };

  const handleMoveToDate = async (itemId: string, targetDate: string) => {
    const targetItem = snapshot.items.find((i) => i.id === itemId);
    if (!targetItem || targetItem.publicationDate === targetDate) return;
    await contentRepository.moveItemToDate(itemId, targetDate);
    setFeedback(`Moved "${targetItem.title}" to ${formatShortDate(targetDate)}.`);
    await refresh();
  };

  const handleDragStart = (event: DragEvent<HTMLElement>, itemId: string) => {
    event.dataTransfer.setData('text/plain', itemId);
    event.dataTransfer.effectAllowed = 'move';
    setDraggingId(itemId);
  };

  const handleDrop = (event: DragEvent<HTMLElement>, targetDate: string) => {
    event.preventDefault();
    const itemId = event.dataTransfer.getData('text/plain') || draggingId;
    setDraggingId(null);
    setDragOverDate(null);
    if (itemId) {
      void handleMoveToDate(itemId, targetDate);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingItem) return;
    const title = deletingItem.title;
    await contentRepository.deleteItem(deletingItem.id);
    setDeletingItem(null);
    setModalOpen(false);
    setEditingItem(null);
    setFeedback(`Deleted "${title}".`);
    await refresh();
  };

  const selectedDayItems = scheduledByDate.get(selectedDate) ?? [];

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
              <CalendarDays className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h1 className="text-balance text-2xl font-semibold tracking-tight text-text-primary sm:text-3xl">
                Content Calendar
              </h1>
              <p className="text-pretty text-sm text-text-secondary sm:text-base">
                Plan publication dates across monthly, weekly, and daily views. Drag entries on
                desktop or edit a post to reschedule on mobile.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => openCreateForDate(selectedDate)}
            className="pressable inline-flex min-h-10 shrink-0 cursor-pointer items-center justify-center gap-1.5 self-start rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink hover:bg-accent-hover sm:self-auto"
          >
            <Plus className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
            New entry
          </button>
        </div>

        {/* Navigation + View Switcher + Filters */}
        <div className="flex flex-col gap-3 border-t border-border-subtle pt-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center rounded-xl bg-subtle p-1">
              <button
                type="button"
                onClick={() => navigatePeriod(-1)}
                aria-label={`Previous ${view}`}
                className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-surface hover:text-text-primary"
              >
                <ChevronLeft className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setSelectedDate(todayIso)}
                className="pressable min-h-8 cursor-pointer rounded-lg px-2.5 text-xs font-semibold text-text-primary hover:bg-surface"
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => navigatePeriod(1)}
                aria-label={`Next ${view}`}
                className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-surface hover:text-text-primary"
              >
                <ChevronRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>

            <h2 className="tabular-nums text-base font-semibold text-text-primary">
              {periodLabel}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="Calendar view"
              className="inline-flex items-center rounded-xl bg-subtle p-1"
            >
              {(['month', 'week', 'day'] as CalendarView[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setView(mode)}
                  aria-pressed={view === mode}
                  className={`pressable min-h-8 cursor-pointer rounded-lg px-3 text-xs font-semibold capitalize ${
                    view === mode
                      ? 'bg-accent-soft text-accent-text shadow-[inset_0_1px_0_rgba(255,255,255,0.7)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]'
                      : 'text-text-secondary hover:text-text-primary'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>

            <select
              aria-label="Filter by platform"
              value={platformFilter}
              onChange={(e) => setPlatformFilter(e.target.value)}
              className="min-h-10 rounded-xl border border-border-subtle bg-surface px-3 text-base text-text-primary sm:text-xs"
            >
              <option value="">All platforms</option>
              {allPlatforms.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by production status"
              value={stageFilter}
              onChange={(e) => setStageFilter(e.target.value)}
              className="min-h-10 rounded-xl border border-border-subtle bg-surface px-3 text-base text-text-primary sm:text-xs"
            >
              <option value="">All statuses</option>
              {PRODUCTION_STAGES.map((stage) => (
                <option key={stage.id} value={stage.id}>
                  {stage.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setShowUnscheduled((prev) => !prev)}
              aria-expanded={showUnscheduled}
              className={`pressable inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold ${
                showUnscheduled
                  ? 'border-accent/30 bg-accent-soft text-accent-text'
                  : 'border-border-subtle bg-subtle text-text-primary hover:bg-accent-soft'
              }`}
            >
              <CalendarPlus className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span className="tabular-nums">Unscheduled ({unscheduledItems.length})</span>
            </button>
          </div>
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

      {/* Optional Unscheduled Ideas Drawer/Strip */}
      {showUnscheduled ? (
        <section aria-label="Unscheduled content" className="card-surface flex flex-col gap-3 rounded-3xl p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-semibold text-text-primary">
              Unscheduled ideas & planned items
            </p>
            <p className="text-xs text-text-secondary">
              Click to schedule, or drag onto a day on desktop.
            </p>
          </div>
          {unscheduledItems.length === 0 ? (
            <p className="text-sm text-text-secondary">
              Every active content item has a publication date.
            </p>
          ) : (
            <ul className="flex flex-wrap gap-2">
              {unscheduledItems.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    draggable
                    onDragStart={(e) => handleDragStart(e, item.id)}
                    onDragEnd={() => {
                      setDraggingId(null);
                      setDragOverDate(null);
                    }}
                    onClick={() => openEditItem(item)}
                    className="pressable inline-flex cursor-pointer items-center gap-2 rounded-xl border border-border-subtle bg-subtle px-3 py-2 text-xs font-medium text-text-primary hover:bg-accent-soft"
                  >
                    <span
                      className={`h-2 w-2 shrink-0 rounded-full ${getPlatformDotClass(item.platform)}`}
                      aria-hidden="true"
                    />
                    <span className="max-w-[14rem] truncate">{item.title}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}

      {/* Main Calendar Body */}
      {loading ? (
        <div className="card-surface rounded-3xl p-8 text-sm text-text-secondary">
          Loading calendar…
        </div>
      ) : view === 'month' ? (
        <div className="flex flex-col gap-4">
          <section
            aria-label="Monthly calendar grid"
            className="card-surface overflow-hidden rounded-3xl p-3 sm:p-4"
          >
            <div className="mb-2 grid grid-cols-7 gap-1 text-center">
              {WEEKDAY_HEADERS.map((day) => (
                <span key={day} className="text-[11px] font-semibold tracking-wide text-text-muted uppercase">
                  {day}
                </span>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
              {monthDates.map((dateIso) => {
                const dateObj = parseIsoDate(dateIso);
                const inMonth = dateObj.getMonth() === selectedDateObj.getMonth();
                const isToday = dateIso === todayIso;
                const isSelected = dateIso === selectedDate;
                const items = scheduledByDate.get(dateIso) ?? [];
                const isDragTarget = dragOverDate === dateIso;

                return (
                  <div
                    key={dateIso}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragOverDate(dateIso);
                    }}
                    onDragLeave={() => {
                      if (dragOverDate === dateIso) setDragOverDate(null);
                    }}
                    onDrop={(e) => handleDrop(e, dateIso)}
                    className={`flex min-h-14 flex-col rounded-xl border p-1 transition-[background-color,border-color] duration-150 sm:min-h-24 sm:p-2 ${
                      isDragTarget
                        ? 'border-accent bg-accent-soft'
                        : isSelected
                          ? 'border-accent/40 bg-subtle'
                          : 'border-border-subtle/70 bg-surface/50'
                    } ${!inMonth ? 'opacity-50' : ''}`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <button
                        type="button"
                        onClick={() => setSelectedDate(dateIso)}
                        aria-label={`Select ${formatDayHeader(dateIso)}`}
                        aria-pressed={isSelected}
                        className={`tabular-nums inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-xs font-semibold ${
                          isToday
                            ? 'bg-accent text-accent-ink'
                            : isSelected
                              ? 'bg-accent-soft text-accent-text'
                              : 'text-text-primary hover:bg-subtle'
                        }`}
                      >
                        {dateObj.getDate()}
                      </button>

                      <button
                        type="button"
                        onClick={() => openCreateForDate(dateIso)}
                        aria-label={`Add entry on ${formatShortDate(dateIso)}`}
                        className="hidden h-5 w-5 cursor-pointer items-center justify-center rounded-md text-text-muted hover:bg-subtle hover:text-text-primary sm:inline-flex"
                      >
                        <Plus className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                      </button>
                    </div>

                    {/* Desktop/tablet item pills */}
                    <ul className="mt-1 hidden flex-col gap-1 sm:flex">
                      {items.slice(0, 3).map((item) => (
                        <li key={item.id}>
                          <button
                            type="button"
                            draggable
                            onDragStart={(e) => handleDragStart(e, item.id)}
                            onDragEnd={() => {
                              setDraggingId(null);
                              setDragOverDate(null);
                            }}
                            onClick={() => openEditItem(item)}
                            className="pressable flex w-full cursor-pointer items-center gap-1.5 rounded-lg bg-subtle px-1.5 py-1 text-start text-[11px] font-medium text-text-primary hover:bg-accent-soft"
                          >
                            <span
                              className={`h-1.5 w-1.5 shrink-0 rounded-full ${getPlatformDotClass(item.platform)}`}
                              aria-hidden="true"
                            />
                            <span className="truncate">{item.title}</span>
                          </button>
                        </li>
                      ))}
                      {items.length > 3 ? (
                        <li className="px-1 text-[10px] font-semibold text-text-muted">
                          +{items.length - 3} more
                        </li>
                      ) : null}
                    </ul>

                    {/* Compact dots on narrow mobile screens */}
                    {items.length > 0 ? (
                      <div className="mt-auto flex flex-wrap justify-center gap-0.5 pt-1 sm:hidden" aria-hidden="true">
                        {items.slice(0, 4).map((item) => (
                          <span
                            key={item.id}
                            className={`h-1.5 w-1.5 rounded-full ${getPlatformDotClass(item.platform)}`}
                          />
                        ))}
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </section>

          {/* Selected Day Agenda (great on mobile & quick glance on desktop) */}
          <section aria-labelledby="selected-day-heading" className="card-surface flex flex-col gap-3 rounded-3xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 id="selected-day-heading" className="text-base font-semibold text-text-primary">
                  {formatDayHeader(selectedDate)}
                </h3>
                <p className="tabular-nums text-xs text-text-secondary">
                  {selectedDayItems.length}{' '}
                  {pluralize(selectedDayItems.length, 'entry', 'entries')} scheduled
                </p>
              </div>
              <button
                type="button"
                onClick={() => openCreateForDate(selectedDate)}
                className="pressable inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-accent-soft px-3 text-xs font-semibold text-accent-text hover:opacity-90"
              >
                <Plus className="h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                Add to day
              </button>
            </div>

            {selectedDayItems.length === 0 ? (
              <p className="rounded-xl bg-subtle p-4 text-sm text-text-secondary">
                Nothing scheduled for this day yet.
              </p>
            ) : (
              <ul className="flex flex-col gap-2">
                {selectedDayItems.map((item) => (
                  <li
                    key={item.id}
                    className="flex flex-col gap-2 rounded-2xl bg-subtle p-3.5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex min-w-0 items-start gap-2.5">
                      <span
                        className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${getPlatformDotClass(item.platform)}`}
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-text-primary">
                          {item.title}
                        </p>
                        <p className="text-xs text-text-secondary">
                          {[
                            item.platform,
                            item.format,
                            formatTimeDisplay(item.publicationTime),
                            PRODUCTION_STAGE_LABELS[item.productionStage],
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditItem(item)}
                        className="pressable inline-flex min-h-9 cursor-pointer items-center gap-1 rounded-xl bg-surface px-3 text-xs font-medium text-text-primary hover:bg-accent-soft"
                      >
                        <Pencil className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingItem(item)}
                        aria-label={`Delete ${item.title}`}
                        className="pressable inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl text-text-secondary hover:bg-danger-bg hover:text-danger-text"
                      >
                        <Trash2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      ) : view === 'week' ? (
        <section aria-label="Weekly calendar view" className="grid gap-3 md:grid-cols-7">
          {weekDates.map((dateIso) => {
            const dateObj = parseIsoDate(dateIso);
            const isToday = dateIso === todayIso;
            const items = scheduledByDate.get(dateIso) ?? [];
            const isDragTarget = dragOverDate === dateIso;

            return (
              <div
                key={dateIso}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOverDate(dateIso);
                }}
                onDragLeave={() => {
                  if (dragOverDate === dateIso) setDragOverDate(null);
                }}
                onDrop={(e) => handleDrop(e, dateIso)}
                className={`card-surface flex min-h-36 flex-col gap-2.5 rounded-2xl p-3 ${
                  isDragTarget ? 'border-accent bg-accent-soft' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-1 border-b border-border-subtle pb-2">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-semibold text-text-muted uppercase">
                      {formatWeekdayShort(dateIso)}
                    </span>
                    <span
                      className={`tabular-nums inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${
                        isToday ? 'bg-accent text-accent-ink' : 'text-text-primary'
                      }`}
                    >
                      {dateObj.getDate()}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => openCreateForDate(dateIso)}
                    aria-label={`Add entry on ${formatShortDate(dateIso)}`}
                    className="pressable inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-subtle hover:text-text-primary"
                  >
                    <Plus className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                  </button>
                </div>

                {items.length === 0 ? (
                  <p className="text-xs text-text-muted">Open day</p>
                ) : (
                  <ul className="flex flex-col gap-1.5">
                    {items.map((item) => (
                      <li key={item.id}>
                        <button
                          type="button"
                          draggable
                          onDragStart={(e) => handleDragStart(e, item.id)}
                          onDragEnd={() => {
                            setDraggingId(null);
                            setDragOverDate(null);
                          }}
                          onClick={() => openEditItem(item)}
                          className="pressable flex w-full cursor-pointer flex-col gap-1 rounded-xl bg-subtle p-2 text-start hover:bg-accent-soft"
                        >
                          <span className="flex items-center gap-1.5">
                            <span
                              className={`h-2 w-2 shrink-0 rounded-full ${getPlatformDotClass(item.platform)}`}
                              aria-hidden="true"
                            />
                            <span className="truncate text-xs font-semibold text-text-primary">
                              {item.title}
                            </span>
                          </span>
                          <span className="text-[11px] text-text-secondary">
                            {[item.platform, formatTimeDisplay(item.publicationTime)]
                              .filter(Boolean)
                              .join(' · ') || PRODUCTION_STAGE_LABELS[item.productionStage]}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </section>
      ) : (
        <section aria-label="Daily calendar view" className="card-surface flex flex-col gap-4 rounded-3xl p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-lg font-semibold text-text-primary">
                {formatDayHeader(selectedDate)}
              </h3>
              <p className="tabular-nums text-xs text-text-secondary">
                {selectedDayItems.length}{' '}
                {pluralize(selectedDayItems.length, 'content piece', 'content pieces')} scheduled
              </p>
            </div>
            <button
              type="button"
              onClick={() => openCreateForDate(selectedDate)}
              className="pressable inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-accent px-4 text-xs font-semibold text-accent-ink hover:bg-accent-hover"
            >
              <Plus className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
              Add entry
            </button>
          </div>

          {selectedDayItems.length === 0 ? (
            <div className="flex flex-col items-start gap-2 rounded-2xl bg-subtle p-6">
              <p className="text-sm font-semibold text-text-primary">No content scheduled</p>
              <p className="text-sm text-text-secondary">
                Schedule a post for this day or pull an unscheduled idea into your calendar.
              </p>
            </div>
          ) : (
            <ul className="flex flex-col gap-3">
              {selectedDayItems.map((item) => (
                <li
                  key={item.id}
                  className="flex flex-col gap-3 rounded-2xl bg-subtle p-4 sm:flex-row sm:items-start sm:justify-between"
                >
                  <div className="flex min-w-0 flex-col gap-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`h-2.5 w-2.5 shrink-0 rounded-full ${getPlatformDotClass(item.platform)}`}
                        aria-hidden="true"
                      />
                      <span className="text-base font-semibold text-text-primary">{item.title}</span>
                      <span className="rounded-full bg-surface px-2.5 py-0.5 text-[11px] font-medium text-text-secondary">
                        {PRODUCTION_STAGE_LABELS[item.productionStage]}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs text-text-secondary">
                      {item.publicationTime ? (
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Clock className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                          {formatTimeDisplay(item.publicationTime)}
                        </span>
                      ) : null}
                      {item.platform ? <span>{item.platform}</span> : null}
                      {item.format ? <span>{item.format}</span> : null}
                    </div>

                    {item.caption ? (
                      <p className="line-clamp-2 max-w-[65ch] text-sm text-text-secondary">
                        {item.caption}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 rounded-xl bg-surface px-2.5 py-1.5 text-xs text-text-secondary">
                      <span className="sr-only">Reschedule {item.title}</span>
                      <input
                        type="date"
                        value={item.publicationDate ?? ''}
                        onChange={(e) => {
                          if (e.target.value) void handleMoveToDate(item.id, e.target.value);
                        }}
                        className="bg-transparent text-base text-text-primary sm:text-xs"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => openEditItem(item)}
                      className="pressable inline-flex min-h-9 cursor-pointer items-center gap-1 rounded-xl bg-surface px-3 text-xs font-medium text-text-primary hover:bg-accent-soft"
                    >
                      <Pencil className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeletingItem(item)}
                      aria-label={`Delete ${item.title}`}
                      className="pressable inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl text-text-secondary hover:bg-danger-bg hover:text-danger-text"
                    >
                      <Trash2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* Modals */}
      <CalendarEntryModal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingItem(null);
        }}
        existingItem={editingItem}
        defaultDate={defaultModalDate}
        customOptions={snapshot.customOptions}
        onSave={handleSave}
        onDelete={(item) => setDeletingItem(item)}
        onAddCustomOption={async (kind, label) => {
          const created = await contentRepository.addCustomOption(kind, label);
          await refresh();
          return created;
        }}
      />

      <ConfirmDialog
        open={Boolean(deletingItem)}
        onClose={() => setDeletingItem(null)}
        onConfirm={() => void handleConfirmDelete()}
        title="Delete calendar entry?"
        description={`"${deletingItem?.title ?? ''}" will be permanently deleted from your workspace.`}
        confirmLabel="Delete entry"
      />
    </div>
  );
}
