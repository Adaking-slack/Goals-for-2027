import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  LayoutGrid,
  List,
  Pin,
  Plus,
  Search,
  StickyNote,
  Tags,
  Trash2,
} from 'lucide-react';
import { ConfirmDialog } from '@/modules/content/components/ConfirmDialog';
import { ModalShell } from '@/modules/content/components/ModalShell';
import { TaxonomyManagerModal } from '@/modules/content/components/TaxonomyManagerModal';
import { knowledgeRepository, makeKnowledgeId } from '../repository';
import { useKnowledge } from '../useKnowledge';
import type { KnowledgeLink, RandomNote } from '../types';

type ViewMode = 'grid' | 'list';
type SortMode = 'updated_desc' | 'created_desc' | 'created_asc';

const inputCls =
  'min-h-10 w-full rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary placeholder:text-text-muted sm:text-sm';

export function RandomNotesPage() {
  const { snapshot, loading, error, refresh } = useKnowledge();
  const [searchParams, setSearchParams] = useSearchParams();

  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [sortBy, setSortBy] = useState<SortMode>('updated_desc');
  const [query, setQuery] = useState('');
  const [catFilter, setCatFilter] = useState('');
  const [tagFilter, setTagFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('');

  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<RandomNote | null>(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [tagsText, setTagsText] = useState('');
  const [pinned, setPinned] = useState(false);
  const [links, setLinks] = useState<KnowledgeLink[]>([]);
  const [linkChoice, setLinkChoice] = useState('');

  const [catsOpen, setCatsOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<RandomNote | null>(null);
  const [busy, setBusy] = useState(false);

  const catById = useMemo(
    () => new Map(snapshot.randomNoteCategories.map((c) => [c.id, c.name])),
    [snapshot.randomNoteCategories],
  );

  const allTags = useMemo(() => {
    const s = new Set<string>();
    for (const n of snapshot.randomNotes) for (const t of n.tags) s.add(t);
    return Array.from(s).sort((a, b) => a.localeCompare(b));
  }, [snapshot.randomNotes]);

  const linkableItems = useMemo(
    () => [
      ...snapshot.journalEntries.map((j) => ({
        key: `journal:${j.id}`,
        kind: 'journal' as const,
        id: j.id,
        label: `Journal: ${j.title || j.entryDateTime.slice(0, 10)}`,
      })),
      ...snapshot.books.map((b) => ({
        key: `book:${b.id}`,
        kind: 'book' as const,
        id: b.id,
        label: `Book: ${b.title}`,
      })),
    ],
    [snapshot.journalEntries, snapshot.books],
  );

  const openEditor = (note: RandomNote | null) => {
    setEditing(note);
    setTitle(note?.title ?? '');
    setContent(note?.content ?? '');
    setCategoryId(note?.categoryId ?? '');
    setTagsText(note?.tags.join(', ') ?? '');
    setPinned(note?.pinned ?? false);
    setLinks(note?.links ?? []);
    setLinkChoice('');
    setEditorOpen(true);
  };

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      openEditor(null);
      const next = new URLSearchParams(searchParams);
      next.delete('new');
      setSearchParams(next, { replace: true });
    }
    const id = searchParams.get('note');
    if (id) {
      const found = snapshot.randomNotes.find((n) => n.id === id);
      if (found) openEditor(found);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, snapshot.randomNotes.length]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return snapshot.randomNotes
      .filter((n) => {
        if (catFilter && n.categoryId !== catFilter) return false;
        if (tagFilter && !n.tags.includes(tagFilter)) return false;
        if (dateFilter && !n.createdAt.startsWith(dateFilter) && !n.updatedAt.startsWith(dateFilter)) {
          return false;
        }
        if (q) {
          const hay = [n.title, n.content, ...n.tags].join(' ').toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        if (sortBy === 'created_desc') return b.createdAt.localeCompare(a.createdAt);
        if (sortBy === 'created_asc') return a.createdAt.localeCompare(b.createdAt);
        return b.updatedAt.localeCompare(a.updatedAt);
      });
  }, [snapshot.randomNotes, query, catFilter, tagFilter, dateFilter, sortBy]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() && !content.trim()) return;
    const now = new Date().toISOString();
    const tags = tagsText
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    setBusy(true);
    try {
      await knowledgeRepository.putRandomNote({
        id: editing?.id ?? makeKnowledgeId('rnote'),
        title: title.trim() || 'Quick note',
        content,
        categoryId: categoryId || null,
        tags,
        pinned,
        links,
        createdAt: editing?.createdAt ?? now,
        updatedAt: now,
      });
      setEditorOpen(false);
      await refresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-5">
      <header className="card-surface flex flex-col gap-4 rounded-3xl p-5 sm:p-7">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex min-w-0 items-start gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-accent-soft text-accent-text shadow-[inset_0_1px_0_rgba(255,255,255,0.78)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]">
              <StickyNote className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h1 className="text-balance text-2xl font-semibold tracking-tight text-text-primary sm:text-3xl">
                Random Notes
              </h1>
              <p className="text-pretty max-w-[60ch] text-sm leading-relaxed text-text-secondary sm:text-base">
                A simple, temporary scratchpad for quick thoughts, reminders, and snippets—easy to
                capture and easy to delete when you&apos;re done.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 self-start lg:self-auto">
            <button
              type="button"
              onClick={() => setCatsOpen(true)}
              className="pressable inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl border border-border-strong bg-subtle px-3.5 text-sm font-medium text-text-primary hover:bg-accent-soft"
            >
              <Tags className="h-4 w-4" aria-hidden="true" />
              Categories
            </button>
            <button
              type="button"
              onClick={() => openEditor(null)}
              className="pressable inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink hover:bg-accent-hover"
            >
              <Plus className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              Add note
            </button>
          </div>
        </div>
      </header>

      {error ? (
        <div role="alert" className="card-surface flex items-center gap-2 rounded-2xl bg-danger-bg p-4 text-sm text-danger-text">
          <AlertCircle className="h-4 w-4" aria-hidden="true" />
          {error}
        </div>
      ) : null}

      <section className="card-surface flex flex-col gap-3 rounded-3xl p-4 sm:p-5">
        <div className="flex flex-col gap-2.5 lg:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search notes…"
              aria-label="Search random notes"
              className="min-h-10 w-full rounded-xl border border-border-subtle bg-surface ps-10 pe-3.5 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <select aria-label="Filter by category" value={catFilter} onChange={(e) => setCatFilter(e.target.value)} className="min-h-10 rounded-xl border border-border-subtle bg-surface px-2.5 text-base text-text-primary sm:text-xs">
              <option value="">All categories</option>
              {snapshot.randomNoteCategories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            {allTags.length > 0 ? (
              <select aria-label="Filter by tag" value={tagFilter} onChange={(e) => setTagFilter(e.target.value)} className="min-h-10 rounded-xl border border-border-subtle bg-surface px-2.5 text-base text-text-primary sm:text-xs">
                <option value="">All tags</option>
                {allTags.map((t) => <option key={t} value={t}>#{t}</option>)}
              </select>
            ) : null}
            <input type="date" aria-label="Filter by date" value={dateFilter} onChange={(e) => setDateFilter(e.target.value)} className="min-h-10 rounded-xl border border-border-subtle bg-surface px-2.5 text-base text-text-primary sm:text-xs" />
            <select aria-label="Sort notes" value={sortBy} onChange={(e) => setSortBy(e.target.value as SortMode)} className="min-h-10 rounded-xl border border-border-subtle bg-surface px-2.5 text-base text-text-primary sm:text-xs">
              <option value="updated_desc">Last updated</option>
              <option value="created_desc">Newest created</option>
              <option value="created_asc">Oldest created</option>
            </select>
            <div className="inline-flex rounded-xl bg-subtle p-1">
              <button type="button" onClick={() => setViewMode('grid')} aria-label="Card view" aria-pressed={viewMode === 'grid'} className={`pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg ${viewMode === 'grid' ? 'bg-accent-soft text-accent-text' : 'text-text-secondary'}`}>
                <LayoutGrid className="h-4 w-4" aria-hidden="true" />
              </button>
              <button type="button" onClick={() => setViewMode('list')} aria-label="List view" aria-pressed={viewMode === 'list'} className={`pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg ${viewMode === 'list' ? 'bg-accent-soft text-accent-text' : 'text-text-secondary'}`}>
                <List className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {loading ? (
        <div className="card-surface rounded-3xl p-6 text-sm text-text-secondary">Loading notes…</div>
      ) : filtered.length === 0 ? (
        <div className="card-surface flex flex-col items-center gap-3 rounded-3xl px-6 py-12 text-center">
          <StickyNote className="h-8 w-8 text-text-muted" strokeWidth={1.5} aria-hidden="true" />
          <p className="text-base font-semibold text-text-primary">
            {snapshot.randomNotes.length === 0 ? 'No random notes yet' : 'No matching notes'}
          </p>
          {snapshot.randomNotes.length === 0 ? (
            <button type="button" onClick={() => openEditor(null)} className="pressable inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink">
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add first note
            </button>
          ) : null}
        </div>
      ) : (
        <ul
          className={
            viewMode === 'grid'
              ? 'grid gap-4 sm:grid-cols-2 lg:grid-cols-3'
              : 'flex flex-col gap-2.5'
          }
        >
          {filtered.map((n) => (
            <li
              key={n.id}
              className="card-surface flex flex-col justify-between gap-3 rounded-3xl p-5"
            >
              <button
                type="button"
                onClick={() => openEditor(n)}
                className="flex flex-1 cursor-pointer flex-col gap-1.5 text-start"
              >
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-base font-semibold text-text-primary">{n.title}</h3>
                  {n.pinned ? <Pin className="h-4 w-4 shrink-0 text-accent-text" aria-hidden="true" /> : null}
                </div>
                <p className="tabular-nums text-[11px] text-text-muted">
                  {n.categoryId && catById.get(n.categoryId)
                    ? `${catById.get(n.categoryId)} · `
                    : ''}
                  Updated {n.updatedAt.slice(0, 10)}
                </p>
                {n.content ? (
                  <p className="line-clamp-4 whitespace-pre-wrap text-sm leading-relaxed text-text-secondary">
                    {n.content}
                  </p>
                ) : null}
                {n.tags.length > 0 ? (
                  <div className="flex flex-wrap gap-1 pt-1">
                    {n.tags.map((t) => (
                      <span key={t} className="rounded-lg bg-subtle px-2 py-0.5 text-[10px] text-text-secondary">
                        #{t}
                      </span>
                    ))}
                  </div>
                ) : null}
              </button>

              <div className="flex items-center justify-end gap-1 border-t border-border-subtle pt-2.5">
                <button
                  type="button"
                  onClick={() =>
                    void knowledgeRepository
                      .putRandomNote({ ...n, pinned: !n.pinned })
                      .then(refresh)
                  }
                  aria-label={n.pinned ? 'Unpin note' : 'Pin note'}
                  className={`pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg ${n.pinned ? 'bg-accent-soft text-accent-text' : 'text-text-secondary hover:bg-subtle'}`}
                >
                  <Pin className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setPendingDelete(n)}
                  aria-label={`Delete ${n.title}`}
                  className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-danger-bg hover:text-danger-text"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {/* Simple Quick Note Editor */}
      <ModalShell
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        title={editing ? 'Edit note' : 'Add note'}
        description={
          editing
            ? `Created ${editing.createdAt.slice(0, 10)} · Updated ${editing.updatedAt.slice(0, 10)}`
            : 'Type whatever you need to keep and save right away.'
        }
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={(e) => void handleSave(e)} className="flex flex-col gap-3">
          <input
            placeholder="Note title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className={inputCls}
          />
          <textarea
            rows={8}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Write your note…"
            className="w-full rounded-2xl border border-border-strong bg-surface px-3.5 py-3 text-base leading-relaxed text-text-primary placeholder:text-text-muted sm:text-sm"
          />
          <div className="grid gap-2.5 sm:grid-cols-2">
            <select aria-label="Category (optional)" value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className={inputCls}>
              <option value="">No category</option>
              {snapshot.randomNoteCategories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <input placeholder="Tags (comma-separated, optional)" value={tagsText} onChange={(e) => setTagsText(e.target.value)} className={inputCls} />
          </div>

          {linkableItems.length > 0 ? (
            <div className="flex flex-col gap-2 rounded-2xl bg-subtle p-3">
              <div className="flex gap-2">
                <select value={linkChoice} onChange={(e) => setLinkChoice(e.target.value)} className={inputCls}>
                  <option value="">Reference a journal entry or book (optional)…</option>
                  {linkableItems.map((i) => <option key={i.key} value={i.key}>{i.label}</option>)}
                </select>
                <button
                  type="button"
                  disabled={!linkChoice}
                  onClick={() => {
                    const match = linkableItems.find((i) => i.key === linkChoice);
                    if (match && !links.some((l) => l.kind === match.kind && l.id === match.id)) {
                      setLinks((prev) => [...prev, { kind: match.kind, id: match.id, label: match.label }]);
                    }
                    setLinkChoice('');
                  }}
                  className="pressable min-h-10 cursor-pointer rounded-xl bg-accent px-3 text-xs font-semibold text-accent-ink disabled:opacity-50"
                >
                  Link
                </button>
              </div>
              {links.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {links.map((l) => (
                    <button
                      key={`${l.kind}:${l.id}`}
                      type="button"
                      onClick={() => setLinks((p) => p.filter((x) => !(x.kind === l.kind && x.id === l.id)))}
                      className="cursor-pointer rounded-lg bg-accent-soft px-2 py-0.5 text-[11px] font-semibold text-accent-text"
                    >
                      {l.label} ×
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}

          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-text-secondary">
            <input type="checkbox" checked={pinned} onChange={(e) => setPinned(e.target.checked)} className="h-4 w-4 accent-[var(--accent)]" />
            Pin this note
          </label>

          <div className="flex justify-between gap-2 border-t border-border-subtle pt-3">
            {editing ? (
              <button
                type="button"
                onClick={() => {
                  setPendingDelete(editing);
                  setEditorOpen(false);
                }}
                className="pressable inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-danger-bg px-3 text-xs font-semibold text-danger-text"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Delete
              </button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <button type="button" onClick={() => setEditorOpen(false)} className="pressable min-h-10 cursor-pointer rounded-xl border border-border-strong bg-subtle px-4 text-sm font-medium text-text-primary">Cancel</button>
              <button type="submit" disabled={busy || (!title.trim() && !content.trim())} className="pressable min-h-10 cursor-pointer rounded-xl bg-accent px-5 text-sm font-semibold text-accent-ink disabled:opacity-50">
                {busy ? 'Saving…' : 'Save note'}
              </button>
            </div>
          </div>
        </form>
      </ModalShell>

      <TaxonomyManagerModal
        open={catsOpen}
        onClose={() => setCatsOpen(false)}
        title="Manage note categories"
        description="Customize optional categories for Random Notes."
        singularLabel="Category"
        items={snapshot.randomNoteCategories.map((c) => ({ id: c.id, name: c.name }))}
        onCreate={async (name) => {
          await knowledgeRepository.createRandomNoteCategory(name);
          await refresh();
        }}
        onRename={async (id, name) => {
          await knowledgeRepository.renameRandomNoteCategory(id, name);
          await refresh();
        }}
        onDelete={async (id) => {
          await knowledgeRepository.deleteRandomNoteCategory(id);
          await refresh();
        }}
      />

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onClose={() => setPendingDelete(null)}
        onConfirm={async () => {
          if (!pendingDelete) return;
          setBusy(true);
          try {
            await knowledgeRepository.deleteRandomNote(pendingDelete.id);
            setPendingDelete(null);
            await refresh();
          } finally {
            setBusy(false);
          }
        }}
        title="Delete note?"
        description={`Permanently delete "${pendingDelete?.title ?? ''}"?`}
        confirmLabel="Delete note"
        busy={busy}
      />
    </div>
  );
}