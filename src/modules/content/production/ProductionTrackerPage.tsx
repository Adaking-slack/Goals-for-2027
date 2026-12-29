import { useEffect, useMemo, useState, type DragEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Bookmark,
  CheckCircle2,
  KanbanSquare,
  Plus,
  Search,
} from 'lucide-react';
import { BUILT_IN_FORMATS, BUILT_IN_PLATFORMS, PRODUCTION_STAGES } from '../constants';
import { formatShortDate, getWeekStartIso, parseIsoDate } from '../dates';
import { getPlatformDotClass, getPriorityBadgeClass } from '../platformStyles';
import { contentRepository } from '../repository';
import { useContentWorkspace } from '../useContentWorkspace';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { ContentDetailModal, type ContentDetailValues } from './ContentDetailModal';
import type { ContentItem, ProductionStage } from '../types';

export function ProductionTrackerPage() {
  const { snapshot, loading, refresh } = useContentWorkspace();
  const [searchParams, setSearchParams] = useSearchParams();

  const [searchQuery, setSearchQuery] = useState('');
  const [platformFilter, setPlatformFilter] = useState('');
  const [formatFilter, setFormatFilter] = useState('');
  const [mobileStage, setMobileStage] = useState<ProductionStage>('idea');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ContentItem | null>(null);
  const [defaultStage, setDefaultStage] = useState<ProductionStage>('idea');
  const [deletingItem, setDeletingItem] = useState<ContentItem | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverStage, setDragOverStage] = useState<ProductionStage | null>(null);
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

  const allFormats = useMemo(() => {
    const custom = snapshot.customOptions
      .filter((opt) => opt.kind === 'format')
      .map((opt) => opt.label);
    const used = activeItems.map((i) => i.format).filter((f): f is string => Boolean(f));
    return Array.from(new Set([...BUILT_IN_FORMATS, ...custom, ...used]));
  }, [snapshot.customOptions, activeItems]);

  // Deep link support for ?item=<id> and ?stage=<stage>
  useEffect(() => {
    const stageParam = searchParams.get('stage') as ProductionStage | null;
    if (stageParam && PRODUCTION_STAGES.some((s) => s.id === stageParam)) {
      setMobileStage(stageParam);
    }

    const itemId = searchParams.get('item');
    if (!itemId || loading) return;
    const found = snapshot.items.find((item) => item.id === itemId);
    if (found) {
      setEditingItem(found);
      setDefaultStage(found.productionStage);
      setMobileStage(found.productionStage);
      setModalOpen(true);
      searchParams.delete('item');
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams, setSearchParams, snapshot.items, loading]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activeItems.filter((item) => {
      if (platformFilter && item.platform !== platformFilter) return false;
      if (formatFilter && item.format !== formatFilter) return false;
      if (q) {
        const hay = [item.title, item.description, item.platform ?? '', item.format ?? '']
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [activeItems, searchQuery, platformFilter, formatFilter]);

  const itemsByStage = useMemo(() => {
    const map = new Map<ProductionStage, ContentItem[]>();
    for (const stage of PRODUCTION_STAGES) {
      map.set(stage.id, []);
    }
    for (const item of filteredItems) {
      const bucket = map.get(item.productionStage) ?? [];
      bucket.push(item);
      map.set(item.productionStage, bucket);
    }
    return map;
  }, [filteredItems]);

  const handleMoveStage = async (itemId: string, targetStage: ProductionStage) => {
    const item = snapshot.items.find((i) => i.id === itemId);
    if (!item || item.productionStage === targetStage) return;

    await contentRepository.updateItem(itemId, {
      productionStage: targetStage,
      ideaStatus: targetStage === 'published' ? 'published' : item.ideaStatus,
      publishedAt:
        targetStage === 'published' ? item.publishedAt ?? new Date().toISOString() : item.publishedAt,
    });
    const stageLabel = PRODUCTION_STAGES.find((s) => s.id === targetStage)?.label ?? targetStage;
    setFeedback(`Moved "${item.title}" to ${stageLabel}.`);
    await refresh();
  };

  const handleSaveDetail = async (values: ContentDetailValues) => {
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
      setFeedback(`Saved workspace for "${values.title}".`);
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
      setFeedback(`Created "${values.title}".`);
    }
    await refresh();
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

  const handleDragStart = (event: DragEvent<HTMLElement>, itemId: string) => {
    event.dataTransfer.setData('text/plain', itemId);
    event.dataTransfer.effectAllowed = 'move';
    setDraggingId(itemId);
  };

  const handleDrop = (event: DragEvent<HTMLElement>, stageId: ProductionStage) => {
    event.preventDefault();
    const itemId = event.dataTransfer.getData('text/plain') || draggingId;
    setDraggingId(null);
    setDragOverStage(null);
    if (itemId) {
      void handleMoveStage(itemId, stageId);
    }
  };

  const renderCard = (item: ContentItem, isMobile = false) => {
    const doneCount = item.checklist.filter((t) => t.completed).length;
    const totalCount = item.checklist.length;
    const pct = totalCount === 0 ? 0 : Math.round((doneCount / totalCount) * 100);

    return (
      <article
        key={item.id}
        draggable={!isMobile}
        onDragStart={(e) => handleDragStart(e, item.id)}
        onDragEnd={() => {
          setDraggingId(null);
          setDragOverStage(null);
        }}
        className="flex flex-col gap-2.5 rounded-2xl border border-border-subtle bg-surface/90 p-3.5 shadow-[0_2px_8px_rgba(18,48,108,0.06)] dark:bg-subtle"
      >
        <button
          type="button"
          onClick={() => {
            setEditingItem(item);
            setDefaultStage(item.productionStage);
            setModalOpen(true);
          }}
          className="flex cursor-pointer flex-col gap-1.5 text-start"
        >
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`h-2 w-2 shrink-0 rounded-full ${getPlatformDotClass(item.platform)}`}
              aria-hidden="true"
            />
            <span className="text-[11px] font-medium text-text-secondary">
              {item.platform ?? 'Unassigned'}
            </span>
            {item.priority === 'high' ? (
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${getPriorityBadgeClass('high')}`}
              >
                High
              </span>
            ) : null}
          </div>

          <p className="text-sm font-semibold leading-snug text-text-primary">{item.title}</p>

          <p className="text-[11px] text-text-muted">
            {[
              item.format,
              item.publicationDate ? formatShortDate(item.publicationDate) : null,
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
        </button>

        {/* Checklist Progress */}
        {totalCount > 0 ? (
          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between text-[11px] text-text-secondary">
              <span className="tabular-nums">
                Checklist {doneCount}/{totalCount}
              </span>
              {item.referenceIds.length > 0 ? (
                <span className="inline-flex items-center gap-1">
                  <Bookmark className="h-3 w-3 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  {item.referenceIds.length}
                </span>
              ) : null}
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-subtle" aria-hidden="true">
              <div
                className="h-full rounded-full bg-accent transition-[width] duration-200 ease-[var(--ease-out)] motion-reduce:transition-none"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        ) : null}

        {/* Accessible stage switcher (always visible on mobile, compact option on desktop too) */}
        <label className="mt-0.5">
          <span className="sr-only">Move stage for {item.title}</span>
          <select
            value={item.productionStage}
            onChange={(e) => void handleMoveStage(item.id, e.target.value as ProductionStage)}
            className="min-h-8 w-full rounded-lg border border-border-subtle bg-subtle px-2 text-base text-text-primary sm:text-[11px]"
          >
            {PRODUCTION_STAGES.map((stage) => (
              <option key={stage.id} value={stage.id}>
                Stage: {stage.label}
              </option>
            ))}
          </select>
        </label>
      </article>
    );
  };

  return (
    <div className="mx-auto flex w-full max-w-[90rem] flex-col gap-5">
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
              <KanbanSquare className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h1 className="text-balance text-2xl font-semibold tracking-tight text-text-primary sm:text-3xl">
                Production Tracker
              </h1>
              <p className="text-pretty text-sm text-text-secondary sm:text-base">
                Move content through all seven production stages. Click any card to open its full
                script, notes, checklist, and linked references.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setEditingItem(null);
              setDefaultStage('idea');
              setModalOpen(true);
            }}
            className="pressable inline-flex min-h-10 shrink-0 cursor-pointer items-center justify-center gap-1.5 self-start rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink hover:bg-accent-hover sm:self-auto"
          >
            <Plus className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
            New item
          </button>
        </div>

        {/* Search & Filter */}
        <div className="grid gap-2.5 border-t border-border-subtle pt-4 sm:grid-cols-3">
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 start-3 h-4 w-4 -translate-y-1/2 text-text-muted"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <label htmlFor="prod-search" className="sr-only">
              Search production items
            </label>
            <input
              id="prod-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search titles…"
              className="min-h-10 w-full rounded-xl border border-border-subtle bg-surface ps-9 pe-3 text-base text-text-primary placeholder:text-text-muted sm:text-xs"
            />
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
            aria-label="Filter by format"
            value={formatFilter}
            onChange={(e) => setFormatFilter(e.target.value)}
            className="min-h-10 rounded-xl border border-border-subtle bg-surface px-3 text-base text-text-primary sm:text-xs"
          >
            <option value="">All formats</option>
            {allFormats.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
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

      {loading ? (
        <div className="card-surface rounded-3xl p-8 text-sm text-text-secondary">
          Loading production board…
        </div>
      ) : (
        <>
          {/* Mobile Stage Switcher View (< lg) */}
          <div className="flex flex-col gap-3 lg:hidden">
            <div
              role="tablist"
              aria-label="Production stages"
              className="flex gap-1.5 overflow-x-auto pb-1"
            >
              {PRODUCTION_STAGES.map((stage) => {
                const count = (itemsByStage.get(stage.id) ?? []).length;
                const active = mobileStage === stage.id;
                return (
                  <button
                    key={stage.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setMobileStage(stage.id)}
                    className={`pressable inline-flex min-h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl px-3 text-xs font-semibold whitespace-nowrap ${
                      active
                        ? 'bg-accent text-accent-ink'
                        : 'card-surface text-text-secondary'
                    }`}
                  >
                    <span>{stage.shortLabel}</span>
                    <span className="tabular-nums opacity-80">{count}</span>
                  </button>
                );
              })}
            </div>

            <section className="card-surface flex flex-col gap-3 rounded-3xl p-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-text-primary">
                  {PRODUCTION_STAGES.find((s) => s.id === mobileStage)?.label}
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setEditingItem(null);
                    setDefaultStage(mobileStage);
                    setModalOpen(true);
                  }}
                  className="pressable inline-flex min-h-8 cursor-pointer items-center gap-1 rounded-lg bg-accent-soft px-2.5 text-xs font-semibold text-accent-text"
                >
                  <Plus className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                  Add
                </button>
              </div>

              {(itemsByStage.get(mobileStage) ?? []).length === 0 ? (
                <p className="rounded-xl bg-subtle p-4 text-sm text-text-secondary">
                  No content items in this stage yet.
                </p>
              ) : (
                <div className="flex flex-col gap-2.5">
                  {(itemsByStage.get(mobileStage) ?? []).map((item) => renderCard(item, true))}
                </div>
              )}
            </section>
          </div>

          {/* Desktop 7-Column Kanban Board (lg+) */}
          <div className="hidden gap-3 overflow-x-auto pb-2 lg:flex">
            {PRODUCTION_STAGES.map((stage) => {
              const columnItems = itemsByStage.get(stage.id) ?? [];
              const isDropTarget = dragOverStage === stage.id;
              return (
                <section
                  key={stage.id}
                  aria-label={`${stage.label} stage`}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOverStage(stage.id);
                  }}
                  onDragLeave={() => {
                    if (dragOverStage === stage.id) setDragOverStage(null);
                  }}
                  onDrop={(e) => handleDrop(e, stage.id)}
                  className={`card-surface flex w-64 shrink-0 flex-col gap-3 rounded-2xl p-3 transition-[border-color,background-color] duration-150 ${
                    isDropTarget ? 'border-accent bg-accent-soft' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 px-1">
                    <div className="flex min-w-0 items-center gap-2">
                      <h2 className="truncate text-xs font-semibold tracking-wide text-text-primary uppercase">
                        {stage.label}
                      </h2>
                      <span className="tabular-nums rounded-full bg-subtle px-2 py-0.5 text-[11px] font-semibold text-text-secondary">
                        {columnItems.length}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingItem(null);
                        setDefaultStage(stage.id);
                        setModalOpen(true);
                      }}
                      aria-label={`Add item to ${stage.label}`}
                      className="pressable inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-subtle hover:text-text-primary"
                    >
                      <Plus className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                    </button>
                  </div>

                  <div className="flex min-h-40 flex-col gap-2.5">
                    {columnItems.length === 0 ? (
                      <p className="rounded-xl border border-dashed border-border-strong/50 px-3 py-5 text-center text-xs text-text-muted">
                        Drop items here
                      </p>
                    ) : (
                      columnItems.map((item) => renderCard(item, false))
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        </>
      )}

      <ContentDetailModal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingItem(null);
        }}
        existingItem={editingItem}
        defaultStage={defaultStage}
        customOptions={snapshot.customOptions}
        references={snapshot.references}
        onSave={handleSaveDetail}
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
        title="Delete content item?"
        description={`"${deletingItem?.title ?? ''}" and any linked performance records will be permanently removed.`}
        confirmLabel="Delete item"
      />
    </div>
  );
}
