import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Archive,
  ArchiveRestore,
  ArrowLeft,
  Bookmark,
  CalendarPlus,
  CheckCircle2,
  Copy,
  Lightbulb,
  Pencil,
  Plus,
  Search,
  Settings2,
  Trash2,
} from 'lucide-react';
import { BUILT_IN_FORMATS, BUILT_IN_PLATFORMS, IDEA_STATUS_LABELS } from '../constants';
import { formatShortDate, pluralize } from '../dates';
import { contentRepository } from '../repository';
import { useContentWorkspace } from '../useContentWorkspace';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { TaxonomyManagerModal } from '../components/TaxonomyManagerModal';
import { IdeaFormModal, type IdeaFormValues } from './IdeaFormModal';
import { PlanIdeaModal } from './PlanIdeaModal';
import type { ContentItem, IdeaStatus } from '../types';

type SortOption = 'newest' | 'oldest' | 'updated' | 'title';
type StatusFilter = 'active' | 'all' | IdeaStatus;

const STATUS_BADGE_CLASSES: Record<IdeaStatus, string> = {
  raw: 'bg-subtle text-text-secondary',
  developing: 'bg-warning-bg text-warning-text',
  ready: 'bg-success-bg text-success-text',
  planned: 'bg-accent-soft text-accent-text',
  published: 'bg-success-bg text-success-text',
  archived: 'bg-subtle text-text-muted',
};

export function ContentIdeasBankPage() {
  const { snapshot, loading, refresh } = useContentWorkspace();
  const [searchParams, setSearchParams] = useSearchParams();

  const [quickTitle, setQuickTitle] = useState('');
  const [quickSaving, setQuickSaving] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [platformFilter, setPlatformFilter] = useState('');
  const [formatFilter, setFormatFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('active');
  const [sortBy, setSortBy] = useState<SortOption>('newest');

  const [formOpen, setFormOpen] = useState(false);
  const [editingIdea, setEditingIdea] = useState<ContentItem | null>(null);
  const [planningIdea, setPlanningIdea] = useState<ContentItem | null>(null);
  const [deletingIdea, setDeletingIdea] = useState<ContentItem | null>(null);
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const ideas = useMemo(
    () => snapshot.items.filter((item) => item.inIdeasBank),
    [snapshot.items],
  );

  const categoryById = useMemo(
    () => new Map(snapshot.categories.map((cat) => [cat.id, cat.name])),
    [snapshot.categories],
  );

  const allPlatforms = useMemo(() => {
    const custom = snapshot.customOptions
      .filter((opt) => opt.kind === 'platform')
      .map((opt) => opt.label);
    const used = ideas.map((i) => i.platform).filter((p): p is string => Boolean(p));
    return Array.from(new Set([...BUILT_IN_PLATFORMS, ...custom, ...used]));
  }, [snapshot.customOptions, ideas]);

  const allFormats = useMemo(() => {
    const custom = snapshot.customOptions
      .filter((opt) => opt.kind === 'format')
      .map((opt) => opt.label);
    const used = ideas.map((i) => i.format).filter((f): f is string => Boolean(f));
    return Array.from(new Set([...BUILT_IN_FORMATS, ...custom, ...used]));
  }, [snapshot.customOptions, ideas]);

  // Open an idea directly when navigating from the dashboard via ?item=<id>
  useEffect(() => {
    const targetId = searchParams.get('item');
    if (!targetId || loading) return;
    const found = snapshot.items.find((i) => i.id === targetId);
    if (found) {
      setEditingIdea(found);
      setFormOpen(true);
      searchParams.delete('item');
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams, setSearchParams, snapshot.items, loading]);

  const filteredIdeas = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const list = ideas.filter((item) => {
      if (statusFilter === 'active' && (item.ideaStatus === 'archived' || item.archivedAt)) {
        return false;
      }
      if (
        statusFilter !== 'active' &&
        statusFilter !== 'all' &&
        item.ideaStatus !== statusFilter
      ) {
        return false;
      }
      if (categoryFilter && item.categoryId !== categoryFilter) return false;
      if (platformFilter && item.platform !== platformFilter) return false;
      if (formatFilter && item.format !== formatFilter) return false;
      if (q) {
        const haystack = [
          item.title,
          item.description,
          item.topic,
          item.notes,
          item.platform ?? '',
          item.format ?? '',
          item.tags.join(' '),
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    return list.sort((a, b) => {
      if (sortBy === 'oldest') return a.createdAt.localeCompare(b.createdAt);
      if (sortBy === 'updated') return b.updatedAt.localeCompare(a.updatedAt);
      if (sortBy === 'title') return a.title.localeCompare(b.title);
      return b.createdAt.localeCompare(a.createdAt);
    });
  }, [ideas, searchQuery, categoryFilter, platformFilter, formatFilter, statusFilter, sortBy]);

  const handleQuickCapture = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = quickTitle.trim();
    if (!trimmed) return;
    setQuickSaving(true);
    try {
      await contentRepository.createItem({ title: trimmed, inIdeasBank: true });
      setQuickTitle('');
      setFeedback(`Saved "${trimmed}" as a Raw Idea.`);
      await refresh();
    } finally {
      setQuickSaving(false);
    }
  };

  const handleSaveForm = async (values: IdeaFormValues) => {
    if (editingIdea) {
      await contentRepository.updateItem(editingIdea.id, {
        ...values,
        archivedAt: values.ideaStatus === 'archived' ? editingIdea.archivedAt ?? new Date().toISOString() : null,
      });
      setFeedback(`Updated "${values.title}".`);
    } else {
      await contentRepository.createItem({
        ...values,
        inIdeasBank: true,
        archivedAt: values.ideaStatus === 'archived' ? new Date().toISOString() : null,
      });
      setFeedback(`Added "${values.title}" to Ideas Bank.`);
    }
    await refresh();
  };

  const handleDuplicate = async (idea: ContentItem) => {
    await contentRepository.duplicateItem(idea.id);
    setFeedback(`Duplicated "${idea.title}".`);
    await refresh();
  };

  const handleArchiveToggle = async (idea: ContentItem) => {
    if (idea.ideaStatus === 'archived' || idea.archivedAt) {
      await contentRepository.restoreItem(idea.id);
      setFeedback(`Restored "${idea.title}".`);
    } else {
      await contentRepository.archiveItem(idea.id);
      setFeedback(`Archived "${idea.title}".`);
    }
    await refresh();
  };

  const handleConfirmDelete = async () => {
    if (!deletingIdea) return;
    const title = deletingIdea.title;
    await contentRepository.deleteItem(deletingIdea.id);
    setDeletingIdea(null);
    setFeedback(`Deleted "${title}".`);
    await refresh();
  };

  const handleConfirmPlan = async (plan: {
    plannedWeekStart: string | null;
    publicationDate: string | null;
    publicationTime: string | null;
    addToCalendar: boolean;
  }) => {
    if (!planningIdea) return;
    await contentRepository.convertIdeaToPlannedContent(planningIdea.id, plan);
    setFeedback(`Moved "${planningIdea.title}" to planned content.`);
    await refresh();
  };

  const hasActiveFilters = Boolean(
    searchQuery || categoryFilter || platformFilter || formatFilter || statusFilter !== 'active',
  );

  const clearFilters = () => {
    setSearchQuery('');
    setCategoryFilter('');
    setPlatformFilter('');
    setFormatFilter('');
    setStatusFilter('active');
  };

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
      <Link
        to="/content"
        className="pressable inline-flex min-h-9 w-fit items-center gap-1.5 rounded-xl bg-subtle px-3 py-1.5 text-sm font-medium text-text-primary hover:bg-accent-soft hover:text-accent-text"
      >
        <ArrowLeft className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
        Content Creation Workspace
      </Link>

      {/* Header + Instant Quick Capture */}
      <header className="card-surface flex flex-col gap-5 rounded-3xl p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent-text">
              <Lightbulb className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h1 className="text-balance text-2xl font-semibold tracking-tight text-text-primary sm:text-3xl">
                Content Ideas Bank
              </h1>
              <p className="text-pretty text-sm text-text-secondary sm:text-base">
                Capture rough concepts immediately, organize them with categories and tags, and
                convert ready ideas into planned content without re-entering details.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setCategoriesOpen(true)}
              className="pressable inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-border-strong bg-subtle px-3.5 text-sm font-medium text-text-primary hover:bg-accent-soft"
            >
              <Settings2 className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              Categories
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingIdea(null);
                setFormOpen(true);
              }}
              className="pressable inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink hover:bg-accent-hover"
            >
              <Plus className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
              Detailed idea
            </button>
          </div>
        </div>

        {/* Title-only quick capture */}
        <form onSubmit={(e) => void handleQuickCapture(e)} className="flex flex-col gap-2 sm:flex-row">
          <label htmlFor="quick-idea-input" className="sr-only">
            Quick capture idea title
          </label>
          <input
            id="quick-idea-input"
            type="text"
            value={quickTitle}
            onChange={(e) => setQuickTitle(e.target.value)}
            placeholder="Quick capture: type an idea title and press Enter…"
            className="min-h-11 min-w-0 flex-1 rounded-xl border border-border-strong bg-surface px-4 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
          />
          <button
            type="submit"
            disabled={quickSaving || !quickTitle.trim()}
            className="pressable inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-border-strong bg-subtle px-4 text-sm font-semibold text-text-primary hover:bg-accent-soft hover:text-accent-text disabled:cursor-not-allowed disabled:opacity-55"
          >
            <Plus className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
            Save idea
          </button>
        </form>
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

      {/* Search, Filter & Sort Toolbar */}
      <section aria-label="Filter and sort ideas" className="card-surface flex flex-col gap-3 rounded-2xl p-4">
        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 start-3.5 h-4 w-4 -translate-y-1/2 text-text-muted"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <label htmlFor="ideas-search" className="sr-only">
            Search ideas
          </label>
          <input
            id="ideas-search"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by title, topic, description, tag, or notes…"
            className="min-h-10 w-full rounded-xl border border-border-subtle bg-surface ps-10 pe-3.5 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
            className="min-h-10 rounded-xl border border-border-subtle bg-surface px-3 text-base text-text-primary sm:text-xs"
          >
            <option value="active">Active ideas</option>
            <option value="all">All statuses</option>
            {Object.entries(IDEA_STATUS_LABELS).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="min-h-10 rounded-xl border border-border-subtle bg-surface px-3 text-base text-text-primary sm:text-xs"
          >
            <option value="">All categories</option>
            {snapshot.categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>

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

          <select
            aria-label="Sort ideas"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            className="col-span-2 min-h-10 rounded-xl border border-border-subtle bg-surface px-3 text-base text-text-primary sm:col-span-1 sm:text-xs"
          >
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="updated">Recently updated</option>
            <option value="title">Title (A–Z)</option>
          </select>
        </div>

        <div className="flex items-center justify-between gap-2 text-xs text-text-secondary">
          <span className="tabular-nums">
            Showing {filteredIdeas.length} {pluralize(filteredIdeas.length, 'idea', 'ideas')}
          </span>
          {hasActiveFilters ? (
            <button
              type="button"
              onClick={clearFilters}
              className="cursor-pointer font-semibold text-accent-text hover:underline"
            >
              Clear filters
            </button>
          ) : null}
        </div>
      </section>

      {/* Ideas Grid */}
      {loading ? (
        <div className="card-surface rounded-3xl p-8 text-sm text-text-secondary">
          Loading ideas…
        </div>
      ) : filteredIdeas.length === 0 ? (
        <div className="card-surface flex flex-col items-start gap-3 rounded-3xl p-8">
          <p className="text-base font-semibold text-text-primary">
            {ideas.length === 0 ? 'No content ideas yet' : 'No ideas match your current filters'}
          </p>
          <p className="max-w-[60ch] text-sm text-text-secondary">
            {ideas.length === 0
              ? 'Start by typing a quick title in the box above or create a detailed idea with tags, links, and attachments.'
              : 'Try broadening your search or clearing the active filters.'}
          </p>
          {ideas.length === 0 ? (
            <button
              type="button"
              onClick={() => {
                setEditingIdea(null);
                setFormOpen(true);
              }}
              className="pressable inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink hover:bg-accent-hover"
            >
              <Plus className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
              Add your first idea
            </button>
          ) : (
            <button
              type="button"
              onClick={clearFilters}
              className="pressable min-h-10 cursor-pointer rounded-xl bg-subtle px-4 text-sm font-medium text-text-primary hover:bg-accent-soft"
            >
              Clear filters
            </button>
          )}
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredIdeas.map((idea) => {
            const categoryName = idea.categoryId ? categoryById.get(idea.categoryId) : null;
            const isArchived = idea.ideaStatus === 'archived' || Boolean(idea.archivedAt);
            const cover = idea.attachments[0];

            return (
              <li key={idea.id} className="flex">
                <article className="card-surface flex w-full flex-col justify-between gap-4 rounded-3xl p-5">
                  <div className="flex flex-col gap-3">
                    {cover ? (
                      <img
                        src={cover.dataUrl}
                        alt={cover.name}
                        className="h-32 w-full rounded-2xl border border-border-subtle object-cover"
                      />
                    ) : null}

                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap ${
                          STATUS_BADGE_CLASSES[idea.ideaStatus]
                        }`}
                      >
                        {IDEA_STATUS_LABELS[idea.ideaStatus]}
                      </span>
                      {categoryName ? (
                        <span className="rounded-full bg-surface px-2.5 py-0.5 text-[11px] font-medium text-text-secondary whitespace-nowrap">
                          {categoryName}
                        </span>
                      ) : null}
                    </div>

                    <div className="flex flex-col gap-1">
                      <h2 className="text-base font-semibold leading-snug text-text-primary">
                        {idea.title}
                      </h2>
                      {idea.description ? (
                        <p className="line-clamp-2 text-sm text-text-secondary">
                          {idea.description}
                        </p>
                      ) : null}
                    </div>

                    {(idea.platform || idea.format || idea.topic) ? (
                      <p className="text-xs font-medium text-text-muted">
                        {[idea.platform, idea.format, idea.topic].filter(Boolean).join(' · ')}
                      </p>
                    ) : null}

                    {idea.tags.length > 0 ? (
                      <ul className="flex flex-wrap gap-1.5">
                        {idea.tags.slice(0, 4).map((tag) => (
                          <li
                            key={tag}
                            className="rounded-lg bg-subtle px-2 py-0.5 text-[11px] font-medium text-text-secondary"
                          >
                            #{tag}
                          </li>
                        ))}
                        {idea.tags.length > 4 ? (
                          <li className="px-1 text-[11px] font-medium text-text-muted">
                            +{idea.tags.length - 4}
                          </li>
                        ) : null}
                      </ul>
                    ) : null}

                    <div className="flex flex-wrap items-center gap-3 text-xs text-text-muted">
                      <span className="tabular-nums">
                        Added {formatShortDate(idea.createdAt.slice(0, 10))}
                      </span>
                      {idea.referenceIds.length > 0 ? (
                        <span className="inline-flex items-center gap-1">
                          <Bookmark className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                          {idea.referenceIds.length}{' '}
                          {pluralize(idea.referenceIds.length, 'ref', 'refs')}
                        </span>
                      ) : null}
                      {idea.publicationDate ? (
                        <span className="tabular-nums font-medium text-accent-text">
                          Scheduled {formatShortDate(idea.publicationDate)}
                        </span>
                      ) : null}
                    </div>
                  </div>

                  {/* Card Actions */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle pt-3">
                    {!isArchived ? (
                      <button
                        type="button"
                        onClick={() => setPlanningIdea(idea)}
                        className="pressable inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-accent-soft px-3 text-xs font-semibold text-accent-text hover:opacity-90"
                      >
                        <CalendarPlus className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                        Plan
                      </button>
                    ) : (
                      <span className="text-xs font-medium text-text-muted">Archived</span>
                    )}

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingIdea(idea);
                          setFormOpen(true);
                        }}
                        aria-label={`Edit ${idea.title}`}
                        title="Edit"
                        className="pressable inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl text-text-secondary hover:bg-subtle hover:text-text-primary"
                      >
                        <Pencil className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDuplicate(idea)}
                        aria-label={`Duplicate ${idea.title}`}
                        title="Duplicate"
                        className="pressable inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl text-text-secondary hover:bg-subtle hover:text-text-primary"
                      >
                        <Copy className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleArchiveToggle(idea)}
                        aria-label={
                          isArchived ? `Restore ${idea.title}` : `Archive ${idea.title}`
                        }
                        title={isArchived ? 'Restore' : 'Archive'}
                        className="pressable inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl text-text-secondary hover:bg-subtle hover:text-text-primary"
                      >
                        {isArchived ? (
                          <ArchiveRestore className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                        ) : (
                          <Archive className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingIdea(idea)}
                        aria-label={`Delete ${idea.title}`}
                        title="Delete"
                        className="pressable inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl text-text-secondary hover:bg-danger-bg hover:text-danger-text"
                      >
                        <Trash2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </article>
              </li>
            );
          })}
        </ul>
      )}

      {/* Modals */}
      <IdeaFormModal
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditingIdea(null);
        }}
        existingIdea={editingIdea}
        categories={snapshot.categories}
        customOptions={snapshot.customOptions}
        references={snapshot.references}
        onSave={handleSaveForm}
        onAddCustomOption={async (kind, label) => {
          const created = await contentRepository.addCustomOption(kind, label);
          await refresh();
          return created;
        }}
        onOpenCategories={() => setCategoriesOpen(true)}
      />

      <PlanIdeaModal
        open={Boolean(planningIdea)}
        onClose={() => setPlanningIdea(null)}
        idea={planningIdea}
        onConfirm={handleConfirmPlan}
      />

      <TaxonomyManagerModal
        open={categoriesOpen}
        onClose={() => setCategoriesOpen(false)}
        title="Manage idea categories"
        description="Customize the categories used to organize your content ideas."
        singularLabel="Category"
        items={snapshot.categories}
        onCreate={async (name) => {
          await contentRepository.createCategory(name);
          await refresh();
        }}
        onRename={async (id, name) => {
          await contentRepository.updateCategory(id, name);
          await refresh();
        }}
        onDelete={async (id) => {
          await contentRepository.deleteCategory(id);
          if (categoryFilter === id) setCategoryFilter('');
          await refresh();
        }}
      />

      <ConfirmDialog
        open={Boolean(deletingIdea)}
        onClose={() => setDeletingIdea(null)}
        onConfirm={() => void handleConfirmDelete()}
        title="Delete content idea?"
        description={`"${deletingIdea?.title ?? ''}" and any linked performance entries will be permanently removed.`}
        confirmLabel="Delete idea"
      />
    </div>
  );
}
