import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Archive,
  ArchiveRestore,
  CheckCircle2,
  Clock,
  Copy,
  Image as ImageIcon,
  LayoutGrid,
  Move,
  Palette,
  Pencil,
  Plus,
  Search,
  Settings2,
  Trash2,
} from 'lucide-react';
import { MOODBOARD_LAYOUT_LABELS } from './constants';
import { moodBoardRepository } from './repository';
import { useMoodBoards } from './useMoodBoards';
import { BoardFormModal, type BoardFormValues } from './BoardFormModal';
import { ConfirmDialog } from '@/modules/content/components/ConfirmDialog';
import { TaxonomyManagerModal } from '@/modules/content/components/TaxonomyManagerModal';
import type { MoodBoard, MoodBoardItem } from './types';

type SortOption = 'updated' | 'created' | 'name';
type StatusFilter = 'active' | 'archived' | 'all';

const pluralRules = new Intl.PluralRules('en-US');

function pluralize(count: number, singular: string, plural: string): string {
  return pluralRules.select(count) === 'one' ? singular : plural;
}

function formatDateShort(iso: string): string {
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(iso));
}

function BoardThumbnail({
  board,
  boardItems,
}: {
  board: MoodBoard;
  boardItems: MoodBoardItem[];
}) {
  if (board.coverImageDataUrl) {
    return (
      <img
        src={board.coverImageDataUrl}
        alt={board.title}
        className="h-40 w-full object-cover"
      />
    );
  }

  const imagePreviews = boardItems
    .map((item) => item.imageDataUrl)
    .filter((url): url is string => Boolean(url))
    .slice(0, 4);

  if (imagePreviews.length === 1) {
    return <img src={imagePreviews[0]} alt={board.title} className="h-40 w-full object-cover" />;
  }

  if (imagePreviews.length >= 2) {
    return (
      <div className="grid h-40 w-full grid-cols-2 gap-0.5 bg-border-subtle">
        {imagePreviews.map((src, idx) => (
          <img
            key={idx}
            src={src}
            alt=""
            className="h-full w-full object-cover"
          />
        ))}
      </div>
    );
  }

  return (
    <div className="flex h-40 w-full flex-col items-center justify-center gap-2 bg-subtle/80 text-text-muted">
      <ImageIcon className="h-7 w-7 opacity-60" strokeWidth={1.5} aria-hidden="true" />
      <span className="text-xs font-medium">
        {boardItems.length === 0 ? 'Empty board' : `${boardItems.length} saved notes/links`}
      </span>
    </div>
  );
}

export function MoodBoardHomePage() {
  const { snapshot, loading, error, refresh } = useMoodBoards();

  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('active');
  const [sortBy, setSortBy] = useState<SortOption>('updated');

  const [formOpen, setFormOpen] = useState(false);
  const [editingBoard, setEditingBoard] = useState<MoodBoard | null>(null);
  const [deletingBoard, setDeletingBoard] = useState<MoodBoard | null>(null);
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const categoryById = useMemo(
    () => new Map(snapshot.categories.map((cat) => [cat.id, cat.name])),
    [snapshot.categories],
  );

  const itemsByBoardId = useMemo(() => {
    const map = new Map<string, MoodBoardItem[]>();
    for (const item of snapshot.items) {
      const bucket = map.get(item.boardId) ?? [];
      bucket.push(item);
      map.set(item.boardId, bucket);
    }
    return map;
  }, [snapshot.items]);

  const recentlyUpdatedBoards = useMemo(
    () =>
      snapshot.boards
        .filter((b) => !b.archivedAt)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .slice(0, 4),
    [snapshot.boards],
  );

  const filteredBoards = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return snapshot.boards
      .filter((board) => {
        if (statusFilter === 'active' && board.archivedAt) return false;
        if (statusFilter === 'archived' && !board.archivedAt) return false;
        if (categoryFilter && board.categoryId !== categoryFilter) return false;
        if (q) {
          const hay = [board.title, board.description].join(' ').toLowerCase();
          const boardItems = itemsByBoardId.get(board.id) ?? [];
          const itemHay = boardItems
            .map((i) => `${i.title} ${i.description} ${i.notes} ${i.tags.join(' ')}`)
            .join(' ')
            .toLowerCase();
          if (!hay.includes(q) && !itemHay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'name') return a.title.localeCompare(b.title);
        if (sortBy === 'created') return b.createdAt.localeCompare(a.createdAt);
        return b.updatedAt.localeCompare(a.updatedAt);
      });
  }, [snapshot.boards, searchQuery, categoryFilter, statusFilter, sortBy, itemsByBoardId]);

  const handleSaveBoard = async (values: BoardFormValues) => {
    if (editingBoard) {
      await moodBoardRepository.updateBoard(editingBoard.id, values);
      setFeedback(`Updated "${values.title}".`);
    } else {
      await moodBoardRepository.createBoard(values);
      setFeedback(`Created mood board "${values.title}".`);
    }
    await refresh();
  };

  const handleDuplicate = async (board: MoodBoard) => {
    await moodBoardRepository.duplicateBoard(board.id);
    setFeedback(`Duplicated "${board.title}".`);
    await refresh();
  };

  const handleArchiveToggle = async (board: MoodBoard) => {
    if (board.archivedAt) {
      await moodBoardRepository.restoreBoard(board.id);
      setFeedback(`Restored "${board.title}".`);
    } else {
      await moodBoardRepository.archiveBoard(board.id);
      setFeedback(`Archived "${board.title}".`);
    }
    await refresh();
  };

  const handleConfirmDelete = async () => {
    if (!deletingBoard) return;
    const title = deletingBoard.title;
    await moodBoardRepository.deleteBoard(deletingBoard.id);
    setDeletingBoard(null);
    setFeedback(`Deleted "${title}".`);
    await refresh();
  };

  const hasFilters = Boolean(searchQuery || categoryFilter || statusFilter !== 'active');

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
      {/* Header */}
      <header className="card-surface flex flex-col gap-4 rounded-3xl p-5 sm:flex-row sm:items-start sm:justify-between sm:p-7">
        <div className="flex min-w-0 items-start gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-accent-soft text-accent-text shadow-[inset_0_1px_0_rgba(255,255,255,0.78)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]">
            <Palette className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h1 className="text-balance text-2xl font-semibold tracking-tight text-text-primary sm:text-3xl">
              Mood Board
            </h1>
            <p className="text-pretty max-w-[65ch] text-sm leading-relaxed text-text-secondary sm:text-base">
              Collect and arrange visual inspiration, images, quotes, notes, and references across
              free-form canvases and Pinterest-style grids.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setCategoriesOpen(true)}
            className="pressable inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl border border-border-strong bg-subtle px-3.5 text-sm font-medium text-text-primary hover:bg-accent-soft"
          >
            <Settings2 className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            Categories
          </button>

          <button
            type="button"
            onClick={() => {
              setEditingBoard(null);
              setFormOpen(true);
            }}
            className="pressable inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink hover:bg-accent-hover"
          >
            <Plus className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
            Create board
          </button>
        </div>
      </header>

      {error ? (
        <div
          role="alert"
          className="card-surface flex flex-col gap-3 rounded-2xl border-danger-text/30 bg-danger-bg p-5 sm:flex-row sm:items-center sm:justify-between"
        >
          <span className="inline-flex items-start gap-2.5 text-sm text-danger-text">
            <AlertCircle className="mt-0.5 h-4.5 w-4.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            {error}
          </span>
          <button
            type="button"
            onClick={() => void refresh()}
            className="pressable min-h-10 shrink-0 cursor-pointer rounded-xl bg-danger-solid px-4 text-sm font-semibold text-white"
          >
            Try again
          </button>
        </div>
      ) : null}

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

      {/* Recently Updated Quick Shelf */}
      {recentlyUpdatedBoards.length > 0 && !hasFilters ? (
        <section aria-labelledby="recent-boards-heading" className="flex flex-col gap-3">
          <div className="flex items-center gap-2 px-1">
            <Clock className="h-4 w-4 text-text-muted" strokeWidth={1.75} aria-hidden="true" />
            <h2 id="recent-boards-heading" className="text-sm font-semibold text-text-primary">
              Recently updated
            </h2>
          </div>

          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {recentlyUpdatedBoards.map((board) => (
              <li key={board.id}>
                <Link
                  to={`/mood-board/${encodeURIComponent(board.id)}`}
                  className="card-surface pressable flex items-center justify-between gap-3 rounded-2xl px-4 py-3 hover:border-accent/40"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-text-primary">
                      {board.title}
                    </p>
                    <p className="tabular-nums text-xs text-text-muted">
                      Updated {formatDateShort(board.updatedAt)}
                    </p>
                  </div>
                  {board.preferredLayout === 'canvas' ? (
                    <Move className="h-4 w-4 shrink-0 text-accent-text" strokeWidth={1.75} aria-hidden="true" />
                  ) : (
                    <LayoutGrid className="h-4 w-4 shrink-0 text-accent-text" strokeWidth={1.75} aria-hidden="true" />
                  )}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {/* Search, Filter & Sort Toolbar */}
      <section aria-label="Filter and sort boards" className="card-surface flex flex-col gap-3 rounded-2xl p-4">
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative sm:col-span-2">
            <Search
              className="pointer-events-none absolute top-1/2 start-3.5 h-4 w-4 -translate-y-1/2 text-text-muted"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <label htmlFor="mb-search" className="sr-only">
              Search mood boards
            </label>
            <input
              id="mb-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search boards, descriptions, notes, or tags…"
              className="min-h-10 w-full rounded-xl border border-border-subtle bg-surface ps-10 pe-3.5 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
            />
          </div>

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
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
            className="min-h-10 rounded-xl border border-border-subtle bg-surface px-3 text-base text-text-primary sm:text-xs"
          >
            <option value="active">Active boards</option>
            <option value="archived">Archived boards</option>
            <option value="all">All boards</option>
          </select>

          <select
            aria-label="Sort boards"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            className="min-h-10 rounded-xl border border-border-subtle bg-surface px-3 text-base text-text-primary sm:text-xs"
          >
            <option value="updated">Last updated</option>
            <option value="created">Date created</option>
            <option value="name">Name (A–Z)</option>
          </select>
        </div>

        <div className="flex items-center justify-between gap-2 text-xs text-text-secondary">
          <span className="tabular-nums">
            Showing {filteredBoards.length} {pluralize(filteredBoards.length, 'board', 'boards')}
          </span>
          {hasFilters ? (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setCategoryFilter('');
                setStatusFilter('active');
              }}
              className="cursor-pointer font-semibold text-accent-text hover:underline"
            >
              Clear filters
            </button>
          ) : null}
        </div>
      </section>

      {/* Boards Grid */}
      {loading ? (
        <div className="card-surface rounded-3xl p-8 text-sm text-text-secondary">
          Loading mood boards…
        </div>
      ) : filteredBoards.length === 0 ? (
        <div className="card-surface flex flex-col items-start gap-3 rounded-3xl p-8">
          <p className="text-base font-semibold text-text-primary">
            {snapshot.boards.length === 0
              ? 'No mood boards yet'
              : 'No mood boards match your current filters'}
          </p>
          <p className="max-w-[60ch] text-sm text-text-secondary">
            {snapshot.boards.length === 0
              ? 'Create your first board to start collecting visual inspiration, references, quotes, and creative direction.'
              : 'Try broadening your search or clearing the active filters.'}
          </p>
          {snapshot.boards.length === 0 ? (
            <button
              type="button"
              onClick={() => {
                setEditingBoard(null);
                setFormOpen(true);
              }}
              className="pressable inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink hover:bg-accent-hover"
            >
              <Plus className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
              Create your first board
            </button>
          ) : null}
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredBoards.map((board) => {
            const catName = board.categoryId
              ? categoryById.get(board.categoryId) ?? 'Other'
              : 'Uncategorized';
            const boardItems = itemsByBoardId.get(board.id) ?? [];
            const isArchived = Boolean(board.archivedAt);

            return (
              <li key={board.id} className="flex">
                <article className="card-surface flex w-full flex-col overflow-hidden rounded-3xl">
                  <Link
                    to={`/mood-board/${encodeURIComponent(board.id)}`}
                    className="block overflow-hidden border-b border-border-subtle"
                  >
                    <BoardThumbnail board={board} boardItems={boardItems} />
                  </Link>

                  <div className="flex flex-1 flex-col justify-between gap-4 p-5">
                    <div className="flex flex-col gap-2.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-full bg-surface px-2.5 py-0.5 text-[11px] font-medium text-text-secondary">
                          {catName}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full bg-accent-soft px-2.5 py-0.5 text-[11px] font-semibold text-accent-text">
                          {board.preferredLayout === 'canvas' ? (
                            <Move className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
                          ) : (
                            <LayoutGrid className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
                          )}
                          {MOODBOARD_LAYOUT_LABELS[board.preferredLayout]}
                        </span>
                        {isArchived ? (
                          <span className="rounded-full bg-subtle px-2 py-0.5 text-[11px] font-medium text-text-muted">
                            Archived
                          </span>
                        ) : null}
                      </div>

                      <Link
                        to={`/mood-board/${encodeURIComponent(board.id)}`}
                        className="group flex flex-col gap-1"
                      >
                        <h2 className="text-base font-semibold leading-snug text-text-primary group-hover:text-accent-text">
                          {board.title}
                        </h2>
                        {board.description ? (
                          <p className="line-clamp-2 text-sm text-text-secondary">
                            {board.description}
                          </p>
                        ) : null}
                      </Link>

                      <p className="tabular-nums text-xs text-text-muted">
                        {boardItems.length} {pluralize(boardItems.length, 'item', 'items')} ·
                        Created {formatDateShort(board.createdAt)} · Updated{' '}
                        {formatDateShort(board.updatedAt)}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle pt-3">
                      <Link
                        to={`/mood-board/${encodeURIComponent(board.id)}`}
                        className="pressable inline-flex min-h-9 items-center rounded-xl bg-accent-soft px-3.5 text-xs font-semibold text-accent-text hover:opacity-90"
                      >
                        Open board
                      </Link>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingBoard(board);
                            setFormOpen(true);
                          }}
                          aria-label={`Edit ${board.title}`}
                          className="pressable inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl text-text-secondary hover:bg-subtle hover:text-text-primary"
                        >
                          <Pencil className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDuplicate(board)}
                          aria-label={`Duplicate ${board.title}`}
                          className="pressable inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl text-text-secondary hover:bg-subtle hover:text-text-primary"
                        >
                          <Copy className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleArchiveToggle(board)}
                          aria-label={
                            isArchived ? `Restore ${board.title}` : `Archive ${board.title}`
                          }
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
                          onClick={() => setDeletingBoard(board)}
                          aria-label={`Delete ${board.title}`}
                          className="pressable inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl text-text-secondary hover:bg-danger-bg hover:text-danger-text"
                        >
                          <Trash2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              </li>
            );
          })}
        </ul>
      )}

      <BoardFormModal
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditingBoard(null);
        }}
        existingBoard={editingBoard}
        categories={snapshot.categories}
        onSave={handleSaveBoard}
        onOpenCategories={() => setCategoriesOpen(true)}
      />

      <TaxonomyManagerModal
        open={categoriesOpen}
        onClose={() => setCategoriesOpen(false)}
        title="Manage board categories"
        description="Customize the categories used to organize your mood boards."
        singularLabel="Category"
        items={snapshot.categories}
        onCreate={async (name) => {
          await moodBoardRepository.createCategory(name);
          await refresh();
        }}
        onRename={async (id, name) => {
          await moodBoardRepository.updateCategory(id, name);
          await refresh();
        }}
        onDelete={async (id) => {
          await moodBoardRepository.deleteCategory(id);
          if (categoryFilter === id) setCategoryFilter('');
          await refresh();
        }}
      />

      <ConfirmDialog
        open={Boolean(deletingBoard)}
        onClose={() => setDeletingBoard(null)}
        onConfirm={() => void handleConfirmDelete()}
        title="Delete mood board?"
        description={`"${deletingBoard?.title ?? ''}" and all items and collections inside it will be permanently deleted.`}
        confirmLabel="Delete board"
      />
    </div>
  );
}
