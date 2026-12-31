import { useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  FolderPlus,
  LayoutGrid,
  Move,
  Plus,
  Search,
  Settings2,
} from 'lucide-react';
import { MOODBOARD_ITEM_TYPE_LABELS } from '../constants';
import { moodBoardRepository } from '../repository';
import { useMoodBoards } from '../useMoodBoards';
import { AddEditItemModal, type AddEditItemPayload } from './AddEditItemModal';
import { BoardSettingsModal } from './BoardSettingsModal';
import { MoodBoardCanvasView } from './MoodBoardCanvasView';
import { MoodBoardGridView } from './MoodBoardGridView';
import { ConfirmDialog } from '@/modules/content/components/ConfirmDialog';
import { TaxonomyManagerModal } from '@/modules/content/components/TaxonomyManagerModal';
import type { MoodBoardItem, MoodBoardItemType, MoodBoardLayout } from '../types';

export function MoodBoardWorkspacePage() {
  const { boardId } = useParams<{ boardId: string }>();
  const { snapshot, loading, refresh } = useMoodBoards();

  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('');
  const [collectionFilter, setCollectionFilter] = useState<string>('');
  const [tagFilter, setTagFilter] = useState<string>('');

  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MoodBoardItem | null>(null);
  const [deletingItem, setDeletingItem] = useState<MoodBoardItem | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [collectionsOpen, setCollectionsOpen] = useState(false);

  const savedTimerRef = useRef<number | null>(null);

  const markSaved = () => {
    setSaveState('saved');
    if (savedTimerRef.current) window.clearTimeout(savedTimerRef.current);
    savedTimerRef.current = window.setTimeout(() => setSaveState('idle'), 2000);
  };

  const board = useMemo(
    () => snapshot.boards.find((b) => b.id === boardId) ?? null,
    [snapshot.boards, boardId],
  );

  const boardCollections = useMemo(
    () => snapshot.collections.filter((c) => c.boardId === boardId),
    [snapshot.collections, boardId],
  );

  const boardItems = useMemo(
    () => snapshot.items.filter((i) => i.boardId === boardId),
    [snapshot.items, boardId],
  );

  const availableTags = useMemo(() => {
    const set = new Set<string>();
    for (const item of boardItems) {
      for (const tag of item.tags) set.add(tag);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [boardItems]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return boardItems.filter((item) => {
      if (typeFilter && item.type !== typeFilter) return false;
      if (collectionFilter && item.collectionId !== collectionFilter) return false;
      if (tagFilter && !item.tags.includes(tagFilter)) return false;
      if (q) {
        const hay = [
          item.title,
          item.description,
          item.body,
          item.attribution,
          item.notes,
          item.sourcePlatform ?? '',
          item.tags.join(' '),
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [boardItems, searchQuery, typeFilter, collectionFilter, tagFilter]);

  if (loading) {
    return (
      <div className="mx-auto w-full max-w-6xl">
        <div className="card-surface rounded-3xl p-8 text-sm text-text-secondary">
          Loading mood board…
        </div>
      </div>
    );
  }

  if (!board) {
    return (
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-4">
        <div className="card-surface flex flex-col items-start gap-3 rounded-3xl p-8">
          <h1 className="text-xl font-semibold text-text-primary">Board not found</h1>
          <p className="text-sm text-text-secondary">
            This mood board may have been deleted.
          </p>
          <Link
            to="/mood-board"
            className="pressable inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            Back to Mood Boards
          </Link>
        </div>
      </div>
    );
  }

  const handleLayoutSwitch = async (layout: MoodBoardLayout) => {
    if (board.preferredLayout === layout) return;
    setSaveState('saving');
    await moodBoardRepository.updateBoard(board.id, { preferredLayout: layout });
    await refresh();
    markSaved();
  };

  const handleSaveItem = async (payload: AddEditItemPayload) => {
    setSaveState('saving');
    if (editingItem) {
      await moodBoardRepository.updateItem(editingItem.id, {
        title: payload.title,
        description: payload.description,
        body: payload.body,
        attribution: payload.attribution,
        sourceUrl: payload.sourceUrl,
        sourcePlatform: payload.sourcePlatform,
        notes: payload.notes,
        tags: payload.tags,
        collectionId: payload.targetBoardId === board.id ? payload.collectionId : null,
        boardId: payload.targetBoardId,
        imageDataUrl: payload.imageDataUrl,
        imageMimeType: payload.imageMimeType,
      });
    } else if (payload.batchImages && payload.batchImages.length > 0) {
      for (const img of payload.batchImages) {
        await moodBoardRepository.createItem({
          boardId: board.id,
          type: 'image',
          title: payload.title || img.name,
          description: payload.description,
          attribution: payload.attribution,
          sourceUrl: payload.sourceUrl,
          sourcePlatform: payload.sourcePlatform,
          notes: payload.notes,
          tags: payload.tags,
          collectionId: payload.collectionId,
          imageDataUrl: img.dataUrl,
          imageMimeType: img.mimeType,
        });
      }
    } else {
      await moodBoardRepository.createItem({
        boardId: board.id,
        type: payload.type,
        title: payload.title,
        description: payload.description,
        body: payload.body,
        attribution: payload.attribution,
        sourceUrl: payload.sourceUrl,
        sourcePlatform: payload.sourcePlatform,
        notes: payload.notes,
        tags: payload.tags,
        collectionId: payload.collectionId,
        imageDataUrl: payload.imageDataUrl,
        imageMimeType: payload.imageMimeType,
      });
    }
    await refresh();
    markSaved();
  };

  const handleCommitCanvasLayout = (
    itemId: string,
    patch: Partial<Pick<MoodBoardItem, 'x' | 'y' | 'width' | 'height' | 'zIndex'>>,
  ) => {
    setSaveState('saving');
    void moodBoardRepository.updateItem(itemId, patch).then(() => {
      void refresh();
      markSaved();
    });
  };

  const hasFilters = Boolean(searchQuery || typeFilter || collectionFilter || tagFilter);

  return (
    <div className="mx-auto flex w-full max-w-[92rem] flex-col gap-4">
      {/* Compact Workspace Header */}
      <header className="card-surface flex flex-col gap-3 rounded-3xl p-4 sm:p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              to="/mood-board"
              aria-label="Back to Mood Boards"
              className="pressable inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-subtle text-text-primary hover:bg-accent-soft hover:text-accent-text"
            >
              <ArrowLeft className="h-4.5 w-4.5" strokeWidth={1.75} aria-hidden="true" />
            </Link>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="truncate text-xl font-semibold tracking-tight text-text-primary sm:text-2xl">
                  {board.title}
                </h1>
                {saveState === 'saving' ? (
                  <span className="rounded-full bg-subtle px-2.5 py-0.5 text-[11px] font-medium text-text-muted">
                    Saving…
                  </span>
                ) : saveState === 'saved' ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-success-bg px-2.5 py-0.5 text-[11px] font-semibold text-success-text">
                    <Check className="h-3 w-3" strokeWidth={2} aria-hidden="true" />
                    Saved
                  </span>
                ) : null}
              </div>
              {board.description ? (
                <p className="truncate text-xs text-text-secondary sm:text-sm">
                  {board.description}
                </p>
              ) : null}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Lossless Layout Switcher */}
            <div
              role="group"
              aria-label="Board layout"
              className="inline-flex rounded-xl bg-subtle p-1"
            >
              <button
                type="button"
                onClick={() => void handleLayoutSwitch('canvas')}
                aria-pressed={board.preferredLayout === 'canvas'}
                className={`pressable inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-lg px-3 text-xs font-semibold ${
                  board.preferredLayout === 'canvas'
                    ? 'bg-accent-soft text-accent-text'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                <Move className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                Canvas
              </button>
              <button
                type="button"
                onClick={() => void handleLayoutSwitch('grid')}
                aria-pressed={board.preferredLayout === 'grid'}
                className={`pressable inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-lg px-3 text-xs font-semibold ${
                  board.preferredLayout === 'grid'
                    ? 'bg-accent-soft text-accent-text'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                Grid
              </button>
            </div>

            <button
              type="button"
              onClick={() => setCollectionsOpen(true)}
              aria-label="Manage board collections"
              title="Collections"
              className="pressable inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-subtle px-3 text-xs font-semibold text-text-primary hover:bg-accent-soft"
            >
              <FolderPlus className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              <span className="hidden sm:inline">Groups</span>
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label="Board settings"
              title="Board settings"
              className="pressable inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl bg-subtle text-text-primary hover:bg-accent-soft"
            >
              <Settings2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => {
                setEditingItem(null);
                setItemModalOpen(true);
              }}
              className="pressable inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink hover:bg-accent-hover"
            >
              <Plus className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              Add content
            </button>
          </div>
        </div>

        {/* Non-intrusive Search & Filter Bar (only shown once the board has items) */}
        {boardItems.length > 0 ? (
          <div className="grid gap-2 border-t border-border-subtle pt-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 start-3 h-3.5 w-3.5 -translate-y-1/2 text-text-muted"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search within board"
                placeholder="Search items, notes, tags…"
                className="min-h-9 w-full rounded-xl border border-border-subtle bg-surface ps-9 pe-3 text-base text-text-primary placeholder:text-text-muted sm:text-xs"
              />
            </div>

            <select
              aria-label="Filter by content type"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="min-h-9 rounded-xl border border-border-subtle bg-surface px-3 text-base text-text-primary sm:text-xs"
            >
              <option value="">All types</option>
              {Object.entries(MOODBOARD_ITEM_TYPE_LABELS).map(([k, label]) => (
                <option key={k} value={k as MoodBoardItemType}>
                  {label}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by collection"
              value={collectionFilter}
              onChange={(e) => setCollectionFilter(e.target.value)}
              className="min-h-9 rounded-xl border border-border-subtle bg-surface px-3 text-base text-text-primary sm:text-xs"
            >
              <option value="">All groups</option>
              {boardCollections.map((col) => (
                <option key={col.id} value={col.id}>
                  {col.name}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-2">
              <select
                aria-label="Filter by tag"
                value={tagFilter}
                onChange={(e) => setTagFilter(e.target.value)}
                className="min-h-9 min-w-0 flex-1 rounded-xl border border-border-subtle bg-surface px-3 text-base text-text-primary sm:text-xs"
              >
                <option value="">All tags</option>
                {availableTags.map((tag) => (
                  <option key={tag} value={tag}>
                    #{tag}
                  </option>
                ))}
              </select>
              {hasFilters ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setTypeFilter('');
                    setCollectionFilter('');
                    setTagFilter('');
                  }}
                  className="shrink-0 cursor-pointer text-xs font-semibold text-accent-text hover:underline"
                >
                  Clear
                </button>
              ) : null}
            </div>
          </div>
        ) : null}
      </header>

      {/* Main Visual Area */}
      {boardItems.length === 0 ? (
        <div className="card-surface flex min-h-[50dvh] flex-col items-center justify-center gap-3 rounded-3xl p-8 text-center">
          <p className="text-lg font-semibold text-text-primary">This mood board is ready</p>
          <p className="max-w-[52ch] text-sm text-text-secondary">
            Upload images from your device, paste external inspiration links, or add text notes and
            quotes. Switch between Canvas and Grid anytime without losing anything.
          </p>
          <button
            type="button"
            onClick={() => {
              setEditingItem(null);
              setItemModalOpen(true);
            }}
            className="pressable mt-1 inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl bg-accent px-5 text-sm font-semibold text-accent-ink hover:bg-accent-hover"
          >
            <Plus className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
            Add your first item
          </button>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="card-surface flex flex-col items-start gap-2 rounded-3xl p-8">
          <p className="text-base font-semibold text-text-primary">No items match your filters</p>
          <p className="text-sm text-text-secondary">
            Clear your search or filters to view all items on this board.
          </p>
        </div>
      ) : board.preferredLayout === 'canvas' ? (
        <MoodBoardCanvasView
          board={board}
          items={filteredItems}
          onCommitItemLayout={handleCommitCanvasLayout}
          onZoomChange={(zoom) => {
            void moodBoardRepository.updateBoard(board.id, { canvasZoom: zoom });
          }}
          onEditItem={(item) => {
            setEditingItem(item);
            setItemModalOpen(true);
          }}
          onDuplicateItem={(item) => {
            setSaveState('saving');
            void moodBoardRepository.duplicateItem(item.id).then(async () => {
              await refresh();
              markSaved();
            });
          }}
          onDeleteItem={(item) => setDeletingItem(item)}
        />
      ) : (
        <MoodBoardGridView
          board={board}
          items={filteredItems}
          collections={boardCollections}
          onEditItem={(item) => {
            setEditingItem(item);
            setItemModalOpen(true);
          }}
          onDuplicateItem={(item) => {
            setSaveState('saving');
            void moodBoardRepository.duplicateItem(item.id).then(async () => {
              await refresh();
              markSaved();
            });
          }}
          onDeleteItem={(item) => setDeletingItem(item)}
          onReorder={(orderedIds) => {
            setSaveState('saving');
            void moodBoardRepository.reorderItems(board.id, orderedIds).then(async () => {
              await refresh();
              markSaved();
            });
          }}
        />
      )}

      {/* Modals */}
      <AddEditItemModal
        open={itemModalOpen}
        onClose={() => {
          setItemModalOpen(false);
          setEditingItem(null);
        }}
        currentBoardId={board.id}
        allBoards={snapshot.boards}
        collections={boardCollections}
        existingItem={editingItem}
        onSave={handleSaveItem}
        onDelete={(item) => setDeletingItem(item)}
      />

      <BoardSettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        board={board}
        onSave={async (patch) => {
          setSaveState('saving');
          await moodBoardRepository.updateBoard(board.id, patch);
          await refresh();
          markSaved();
        }}
      />

      <TaxonomyManagerModal
        open={collectionsOpen}
        onClose={() => setCollectionsOpen(false)}
        title="Board collections (optional)"
        description="Group items inside this board (for example: Workspace Inspiration, Portfolio Ideas)."
        singularLabel="Group"
        items={boardCollections}
        onCreate={async (name) => {
          await moodBoardRepository.createCollection(board.id, name);
          await refresh();
        }}
        onRename={async (id, name) => {
          await moodBoardRepository.updateCollection(id, name);
          await refresh();
        }}
        onDelete={async (id) => {
          await moodBoardRepository.deleteCollection(id);
          if (collectionFilter === id) setCollectionFilter('');
          await refresh();
        }}
      />

      <ConfirmDialog
        open={Boolean(deletingItem)}
        onClose={() => setDeletingItem(null)}
        onConfirm={async () => {
          if (!deletingItem) return;
          setSaveState('saving');
          await moodBoardRepository.deleteItem(deletingItem.id);
          setDeletingItem(null);
          setItemModalOpen(false);
          setEditingItem(null);
          await refresh();
          markSaved();
        }}
        title="Delete item?"
        description="This item will be permanently removed from this mood board."
        confirmLabel="Delete item"
      />
    </div>
  );
}
