import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  Bookmark,
  CheckCircle2,
  ExternalLink,
  Lightbulb,
  Link2,
  Pencil,
  Plus,
  Search,
  Settings2,
  Trash2,
} from 'lucide-react';
import { REFERENCE_SOURCE_PLATFORMS } from '../constants';
import { formatShortDate, pluralize } from '../dates';
import { contentRepository } from '../repository';
import { useContentWorkspace } from '../useContentWorkspace';
import { extractDomain } from '../urlHelpers';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { TaxonomyManagerModal } from '../components/TaxonomyManagerModal';
import { LinkReferenceModal } from './LinkReferenceModal';
import { ReferenceFormModal, type ReferenceFormValues } from './ReferenceFormModal';
import type { ContentReference } from '../types';

type SortOption = 'newest' | 'oldest' | 'title';

export function ReferenceLibraryPage() {
  const { snapshot, loading, refresh } = useContentWorkspace();

  const [searchQuery, setSearchQuery] = useState('');
  const [platformFilter, setPlatformFilter] = useState('');
  const [collectionFilter, setCollectionFilter] = useState('');
  const [tagFilter, setTagFilter] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('newest');

  const [formOpen, setFormOpen] = useState(false);
  const [editingRef, setEditingRef] = useState<ContentReference | null>(null);
  const [linkingRef, setLinkingRef] = useState<ContentReference | null>(null);
  const [deletingRef, setDeletingRef] = useState<ContentReference | null>(null);
  const [collectionsOpen, setCollectionsOpen] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; ideaId?: string } | null>(null);

  const collectionById = useMemo(
    () => new Map(snapshot.collections.map((c) => [c.id, c.name])),
    [snapshot.collections],
  );

  const availableTags = useMemo(() => {
    const set = new Set<string>();
    for (const ref of snapshot.references) {
      for (const tag of ref.tags) set.add(tag);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [snapshot.references]);

  const filteredRefs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const list = snapshot.references.filter((ref) => {
      if (platformFilter && ref.platform !== platformFilter) return false;
      if (collectionFilter && ref.collectionId !== collectionFilter) return false;
      if (tagFilter && !ref.tags.includes(tagFilter)) return false;
      if (q) {
        const haystack = [
          ref.title,
          ref.url,
          ref.platform,
          ref.description,
          ref.whySaved,
          ref.whatInteresting,
          ref.potentialIdeas,
          ref.tags.join(' '),
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    return list.sort((a, b) => {
      if (sortBy === 'oldest') return a.savedAt.localeCompare(b.savedAt);
      if (sortBy === 'title') return a.title.localeCompare(b.title);
      return b.savedAt.localeCompare(a.savedAt);
    });
  }, [snapshot.references, searchQuery, platformFilter, collectionFilter, tagFilter, sortBy]);

  const handleSave = async (values: ReferenceFormValues) => {
    if (editingRef) {
      await contentRepository.updateReference(editingRef.id, values);
      setFeedback({ text: `Updated "${values.title}".` });
    } else {
      await contentRepository.createReference(values);
      setFeedback({ text: `Saved "${values.title}" to Reference Library.` });
    }
    await refresh();
  };

  const handleConvertToIdea = async (ref: ContentReference) => {
    const created = await contentRepository.convertReferenceToIdea(ref.id);
    if (created) {
      setFeedback({
        text: `Created linked idea "${created.title}".`,
        ideaId: created.id,
      });
      await refresh();
    }
  };

  const handleSaveLinks = async (referenceId: string, linkedContentIds: string[]) => {
    await contentRepository.updateReference(referenceId, { linkedContentIds });
    setFeedback({ text: 'Updated linked content items.' });
    await refresh();
  };

  const handleConfirmDelete = async () => {
    if (!deletingRef) return;
    const title = deletingRef.title;
    await contentRepository.deleteReference(deletingRef.id);
    setDeletingRef(null);
    setFeedback({ text: `Deleted "${title}".` });
    await refresh();
  };

  const hasActiveFilters = Boolean(searchQuery || platformFilter || collectionFilter || tagFilter);

  const clearFilters = () => {
    setSearchQuery('');
    setPlatformFilter('');
    setCollectionFilter('');
    setTagFilter('');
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

      <header className="card-surface flex flex-col gap-4 rounded-3xl p-5 sm:flex-row sm:items-start sm:justify-between sm:p-6">
        <div className="flex min-w-0 items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent-text">
            <Bookmark className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h1 className="text-balance text-2xl font-semibold tracking-tight text-text-primary sm:text-3xl">
              Reference Library
            </h1>
            <p className="text-pretty text-sm text-text-secondary sm:text-base">
              Save inspiration links, hooks, editing references, and screenshots in collections—then
              turn them into content ideas or attach them directly to active work.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setCollectionsOpen(true)}
            className="pressable inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-border-strong bg-subtle px-3.5 text-sm font-medium text-text-primary hover:bg-accent-soft"
          >
            <Settings2 className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            Collections
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingRef(null);
              setFormOpen(true);
            }}
            className="pressable inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink hover:bg-accent-hover"
          >
            <Plus className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
            Save reference
          </button>
        </div>
      </header>

      {feedback ? (
        <div
          role="status"
          aria-live="polite"
          className="card-surface flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-success-bg px-4 py-3 text-sm font-medium text-success-text"
        >
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            {feedback.text}
          </span>
          <div className="flex items-center gap-3">
            {feedback.ideaId ? (
              <Link
                to={`/content/ideas?item=${encodeURIComponent(feedback.ideaId)}`}
                className="text-xs font-semibold underline"
              >
                Open idea
              </Link>
            ) : null}
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="cursor-pointer text-xs font-semibold underline"
            >
              Dismiss
            </button>
          </div>
        </div>
      ) : (
        <div role="status" aria-live="polite" className="sr-only" />
      )}

      {/* Search, Filter & Sort Toolbar */}
      <section aria-label="Filter and sort references" className="card-surface flex flex-col gap-3 rounded-2xl p-4">
        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 start-3.5 h-4 w-4 -translate-y-1/2 text-text-muted"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <label htmlFor="refs-search" className="sr-only">
            Search references
          </label>
          <input
            id="refs-search"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by title, URL, notes, tags, or ideas…"
            className="min-h-10 w-full rounded-xl border border-border-subtle bg-surface ps-10 pe-3.5 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <select
            aria-label="Filter by source platform"
            value={platformFilter}
            onChange={(e) => setPlatformFilter(e.target.value)}
            className="min-h-10 rounded-xl border border-border-subtle bg-surface px-3 text-base text-text-primary sm:text-xs"
          >
            <option value="">All platforms</option>
            {REFERENCE_SOURCE_PLATFORMS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by collection"
            value={collectionFilter}
            onChange={(e) => setCollectionFilter(e.target.value)}
            className="min-h-10 rounded-xl border border-border-subtle bg-surface px-3 text-base text-text-primary sm:text-xs"
          >
            <option value="">All collections</option>
            {snapshot.collections.map((col) => (
              <option key={col.id} value={col.id}>
                {col.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by tag"
            value={tagFilter}
            onChange={(e) => setTagFilter(e.target.value)}
            className="min-h-10 rounded-xl border border-border-subtle bg-surface px-3 text-base text-text-primary sm:text-xs"
          >
            <option value="">All tags</option>
            {availableTags.map((tag) => (
              <option key={tag} value={tag}>
                #{tag}
              </option>
            ))}
          </select>

          <select
            aria-label="Sort references"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            className="min-h-10 rounded-xl border border-border-subtle bg-surface px-3 text-base text-text-primary sm:text-xs"
          >
            <option value="newest">Newest saved</option>
            <option value="oldest">Oldest saved</option>
            <option value="title">Title (A–Z)</option>
          </select>
        </div>

        <div className="flex items-center justify-between gap-2 text-xs text-text-secondary">
          <span className="tabular-nums">
            Showing {filteredRefs.length}{' '}
            {pluralize(filteredRefs.length, 'reference', 'references')}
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

      {/* References Grid */}
      {loading ? (
        <div className="card-surface rounded-3xl p-8 text-sm text-text-secondary">
          Loading references…
        </div>
      ) : filteredRefs.length === 0 ? (
        <div className="card-surface flex flex-col items-start gap-3 rounded-3xl p-8">
          <p className="text-base font-semibold text-text-primary">
            {snapshot.references.length === 0
              ? 'No references saved yet'
              : 'No references match your current filters'}
          </p>
          <p className="max-w-[60ch] text-sm text-text-secondary">
            {snapshot.references.length === 0
              ? 'Save standout videos, hooks, articles, or screenshots here so inspiration is always linked to your workflow.'
              : 'Try broadening your search or clearing the active filters.'}
          </p>
          {snapshot.references.length === 0 ? (
            <button
              type="button"
              onClick={() => {
                setEditingRef(null);
                setFormOpen(true);
              }}
              className="pressable inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink hover:bg-accent-hover"
            >
              <Plus className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
              Save your first reference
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
          {filteredRefs.map((ref) => {
            const collectionName = ref.collectionId ? collectionById.get(ref.collectionId) : null;
            const domain = ref.url ? extractDomain(ref.url) : null;
            const screenshot = ref.screenshots[0];

            return (
              <li key={ref.id} className="flex">
                <article className="card-surface flex w-full flex-col justify-between gap-4 rounded-3xl p-5">
                  <div className="flex flex-col gap-3">
                    {screenshot ? (
                      <img
                        src={screenshot.dataUrl}
                        alt={screenshot.name}
                        className="h-36 w-full rounded-2xl border border-border-subtle object-cover"
                      />
                    ) : null}

                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-[11px] font-semibold text-accent-text whitespace-nowrap">
                        {ref.platform}
                      </span>
                      {collectionName ? (
                        <span className="rounded-full bg-surface px-2.5 py-0.5 text-[11px] font-medium text-text-secondary whitespace-nowrap">
                          {collectionName}
                        </span>
                      ) : null}
                    </div>

                    <div className="flex flex-col gap-1">
                      <h2 className="text-base font-semibold leading-snug text-text-primary">
                        {ref.title}
                      </h2>
                      {ref.description ? (
                        <p className="line-clamp-2 text-sm text-text-secondary">
                          {ref.description}
                        </p>
                      ) : null}
                    </div>

                    {ref.whySaved ? (
                      <p className="rounded-xl bg-subtle px-3 py-2 text-xs text-text-secondary">
                        <span className="font-semibold text-text-primary">Why saved:</span>{' '}
                        {ref.whySaved}
                      </p>
                    ) : null}

                    {/* Safe original link preview (never fails when external sites block embeds) */}
                    {ref.url ? (
                      <a
                        href={ref.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="pressable inline-flex min-h-9 items-center justify-between gap-2 rounded-xl border border-border-subtle bg-surface px-3 py-1.5 text-xs font-medium text-accent-text hover:bg-accent-soft"
                      >
                        <span className="truncate">{domain ?? ref.url}</span>
                        <ExternalLink className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                      </a>
                    ) : null}

                    {ref.tags.length > 0 ? (
                      <ul className="flex flex-wrap gap-1.5">
                        {ref.tags.slice(0, 4).map((tag) => (
                          <li
                            key={tag}
                            className="rounded-lg bg-subtle px-2 py-0.5 text-[11px] font-medium text-text-secondary"
                          >
                            #{tag}
                          </li>
                        ))}
                      </ul>
                    ) : null}

                    <div className="flex flex-wrap items-center gap-3 text-xs text-text-muted">
                      <span className="tabular-nums">
                        Saved {formatShortDate(ref.savedAt.slice(0, 10))}
                      </span>
                      {ref.linkedContentIds.length > 0 ? (
                        <span className="inline-flex items-center gap-1 font-medium text-accent-text">
                          <Link2 className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                          {ref.linkedContentIds.length}{' '}
                          {pluralize(ref.linkedContentIds.length, 'linked item', 'linked items')}
                        </span>
                      ) : null}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle pt-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleConvertToIdea(ref)}
                        className="pressable inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-accent-soft px-3 text-xs font-semibold text-accent-text hover:opacity-90"
                      >
                        <Lightbulb className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                        To idea
                      </button>
                      <button
                        type="button"
                        onClick={() => setLinkingRef(ref)}
                        className="pressable inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-subtle px-2.5 text-xs font-medium text-text-primary hover:bg-accent-soft"
                      >
                        <Link2 className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                        Link
                      </button>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingRef(ref);
                          setFormOpen(true);
                        }}
                        aria-label={`Edit ${ref.title}`}
                        title="Edit"
                        className="pressable inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl text-text-secondary hover:bg-subtle hover:text-text-primary"
                      >
                        <Pencil className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingRef(ref)}
                        aria-label={`Delete ${ref.title}`}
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
      <ReferenceFormModal
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditingRef(null);
        }}
        existingRef={editingRef}
        collections={snapshot.collections}
        onSave={handleSave}
        onOpenCollections={() => setCollectionsOpen(true)}
      />

      <LinkReferenceModal
        open={Boolean(linkingRef)}
        onClose={() => setLinkingRef(null)}
        reference={linkingRef}
        contentItems={snapshot.items}
        onSaveLinks={handleSaveLinks}
      />

      <TaxonomyManagerModal
        open={collectionsOpen}
        onClose={() => setCollectionsOpen(false)}
        title="Manage reference collections"
        description="Organize your inspiration library with custom collections."
        singularLabel="Collection"
        items={snapshot.collections}
        onCreate={async (name) => {
          await contentRepository.createCollection(name);
          await refresh();
        }}
        onRename={async (id, name) => {
          await contentRepository.updateCollection(id, name);
          await refresh();
        }}
        onDelete={async (id) => {
          await contentRepository.deleteCollection(id);
          if (collectionFilter === id) setCollectionFilter('');
          await refresh();
        }}
      />

      <ConfirmDialog
        open={Boolean(deletingRef)}
        onClose={() => setDeletingRef(null)}
        onConfirm={() => void handleConfirmDelete()}
        title="Delete reference?"
        description={`"${deletingRef?.title ?? ''}" will be removed from your Reference Library and unlinked from any connected ideas.`}
        confirmLabel="Delete reference"
      />
    </div>
  );
}
