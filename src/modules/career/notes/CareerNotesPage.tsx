import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  Archive,
  ArchiveRestore,
  FileText,
  Pin,
  Plus,
  Search,
  Tags,
  Trash2,
} from 'lucide-react';
import { ConfirmDialog } from '@/modules/content/components/ConfirmDialog';
import { ModalShell } from '@/modules/content/components/ModalShell';
import { TaxonomyManagerModal } from '@/modules/content/components/TaxonomyManagerModal';
import { careerRepository, makeCareerId } from '../repository';
import { useCareer } from '../useCareer';
import type { CareerLinkType, CareerNote, CareerNoteLink } from '../types';

const inputCls =
  'min-h-10 w-full rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary placeholder:text-text-muted sm:text-sm';

export function CareerNotesPage() {
  const { snapshot, loading, error, refresh } = useCareer();
  const [searchParams, setSearchParams] = useSearchParams();

  const [query, setQuery] = useState('');
  const [catFilter, setCatFilter] = useState('');
  const [tagFilter, setTagFilter] = useState('');
  const [showArchived, setShowArchived] = useState(false);

  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<CareerNote | null>(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [tagsText, setTagsText] = useState('');
  const [pinned, setPinned] = useState(false);
  const [links, setLinks] = useState<CareerNoteLink[]>([]);
  const [linkChoice, setLinkChoice] = useState('');

  const [catsOpen, setCatsOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<CareerNote | null>(null);
  const [busy, setBusy] = useState(false);

  const catById = useMemo(
    () => new Map(snapshot.noteCategories.map((c) => [c.id, c.name])),
    [snapshot.noteCategories],
  );

  const allTags = useMemo(() => {
    const s = new Set<string>();
    for (const n of snapshot.notes) for (const t of n.tags) s.add(t);
    return Array.from(s).sort((a, b) => a.localeCompare(b));
  }, [snapshot.notes]);

  const linkableRecords = useMemo(() => {
    const opts: Array<{ key: string; type: CareerLinkType; id: string; label: string }> = [
      ...snapshot.goals.map((g) => ({ key: `goal:${g.id}`, type: 'goal' as const, id: g.id, label: `Goal: ${g.title}` })),
      ...snapshot.skills.map((s) => ({ key: `skill:${s.id}`, type: 'skill' as const, id: s.id, label: `Skill: ${s.name}` })),
      ...snapshot.courses.map((c) => ({ key: `course:${c.id}`, type: 'course' as const, id: c.id, label: `Course: ${c.name}` })),
      ...snapshot.certifications.map((c) => ({ key: `certification:${c.id}`, type: 'certification' as const, id: c.id, label: `Cert: ${c.name}` })),
      ...snapshot.projects.map((p) => ({ key: `project:${p.id}`, type: 'project' as const, id: p.id, label: `Project: ${p.title}` })),
      ...snapshot.applications.map((a) => ({ key: `application:${a.id}`, type: 'application' as const, id: a.id, label: `App: ${a.company} — ${a.jobTitle}` })),
      ...snapshot.exams.map((e) => ({ key: `exam:${e.id}`, type: 'exam' as const, id: e.id, label: `Exam: ${e.name}` })),
    ];
    return opts;
  }, [snapshot]);

  const openEditor = (note: CareerNote | null) => {
    setEditing(note);
    setTitle(note?.title ?? '');
    setContent(note?.content ?? '');
    setCategoryId(note?.categoryId ?? snapshot.noteCategories[0]?.id ?? '');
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
    const noteId = searchParams.get('note');
    if (noteId) {
      const found = snapshot.notes.find((n) => n.id === noteId);
      if (found) openEditor(found);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, snapshot.notes.length]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return snapshot.notes
      .filter((n) => {
        if (showArchived ? !n.archivedAt : Boolean(n.archivedAt)) return false;
        if (catFilter && n.categoryId !== catFilter) return false;
        if (tagFilter && !n.tags.includes(tagFilter)) return false;
        if (q) {
          const hay = [n.title, n.content, ...n.tags].join(' ').toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return b.updatedAt.localeCompare(a.updatedAt);
      });
  }, [snapshot.notes, query, catFilter, tagFilter, showArchived]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const now = new Date().toISOString();
    const tags = tagsText
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    setBusy(true);
    try {
      await careerRepository.putNote({
        id: editing?.id ?? makeCareerId('cnote'),
        title: title.trim(),
        content,
        categoryId: categoryId || null,
        tags,
        pinned,
        archivedAt: editing?.archivedAt ?? null,
        links,
        attachments: editing?.attachments ?? [],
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
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
      <header className="card-surface flex flex-col gap-4 rounded-3xl p-5 sm:p-7">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex min-w-0 items-start gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-accent-soft text-accent-text shadow-[inset_0_1px_0_rgba(255,255,255,0.78)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]">
              <FileText className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h1 className="text-balance text-2xl font-semibold tracking-tight text-text-primary sm:text-3xl">
                Career Notes
              </h1>
              <p className="text-pretty max-w-[65ch] text-sm leading-relaxed text-text-secondary sm:text-base">
                Standalone notes for interview prep, study takeaways, career planning, and
                networking — optionally linked to any career or academic record.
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
              New note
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

      {/* Filter Bar */}
      <section className="card-surface flex flex-col gap-3 rounded-3xl p-4 sm:flex-row sm:items-center sm:p-5">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search notes, content, or tags…"
            aria-label="Search career notes"
            className="min-h-10 w-full rounded-xl border border-border-subtle bg-surface ps-10 pe-3.5 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <select aria-label="Filter by category" value={catFilter} onChange={(e) => setCatFilter(e.target.value)} className="min-h-10 rounded-xl border border-border-subtle bg-surface px-3 text-base text-text-primary sm:text-xs">
            <option value="">All categories</option>
            {snapshot.noteCategories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          {allTags.length > 0 ? (
            <select aria-label="Filter by tag" value={tagFilter} onChange={(e) => setTagFilter(e.target.value)} className="min-h-10 rounded-xl border border-border-subtle bg-surface px-3 text-base text-text-primary sm:text-xs">
              <option value="">All tags</option>
              {allTags.map((t) => <option key={t} value={t}>#{t}</option>)}
            </select>
          ) : null}
          <button
            type="button"
            onClick={() => setShowArchived((v) => !v)}
            className={`pressable min-h-10 cursor-pointer rounded-xl border px-3 text-xs font-semibold ${showArchived ? 'border-accent bg-accent-soft text-accent-text' : 'border-border-subtle bg-subtle text-text-secondary'}`}
          >
            {showArchived ? 'Showing archived' : 'Show archived'}
          </button>
        </div>
      </section>

      {loading ? (
        <div className="card-surface rounded-3xl p-6 text-sm text-text-secondary">Loading notes…</div>
      ) : filtered.length === 0 ? (
        <div className="card-surface flex flex-col items-center gap-3 rounded-3xl px-6 py-12 text-center">
          <FileText className="h-8 w-8 text-text-muted" strokeWidth={1.5} aria-hidden="true" />
          <p className="text-base font-semibold text-text-primary">
            {snapshot.notes.length === 0 ? 'No notes yet' : 'No matching notes'}
          </p>
          {snapshot.notes.length === 0 ? (
            <button type="button" onClick={() => openEditor(null)} className="pressable inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink">
              <Plus className="h-4 w-4" aria-hidden="true" />
              Create first note
            </button>
          ) : null}
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((n) => (
            <li key={n.id} className="card-surface flex flex-col justify-between gap-3 rounded-3xl p-5">
              <button
                type="button"
                onClick={() => openEditor(n)}
                className="flex flex-1 cursor-pointer flex-col gap-2 text-start"
              >
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-base font-semibold text-text-primary">{n.title}</h3>
                  {n.pinned ? <Pin className="h-4 w-4 shrink-0 text-accent-text" aria-hidden="true" /> : null}
                </div>
                <p className="text-[11px] font-medium text-text-muted">
                  {(n.categoryId && catById.get(n.categoryId)) || 'General'} ·{' '}
                  <span className="tabular-nums">{n.updatedAt.slice(0, 10)}</span>
                </p>
                {n.content ? (
                  <p className="line-clamp-4 whitespace-pre-wrap text-xs leading-relaxed text-text-secondary">
                    {n.content}
                  </p>
                ) : null}
                {(n.tags.length > 0 || n.links.length > 0) ? (
                  <div className="flex flex-wrap gap-1 pt-1">
                    {n.tags.map((t) => (
                      <span key={t} className="rounded-lg bg-subtle px-2 py-0.5 text-[10px] font-medium text-text-secondary">
                        #{t}
                      </span>
                    ))}
                    {n.links.map((l) => (
                      <span key={`${l.type}:${l.id}`} className="rounded-lg bg-accent-soft px-2 py-0.5 text-[10px] font-semibold text-accent-text">
                        {l.label}
                      </span>
                    ))}
                  </div>
                ) : null}
              </button>

              <div className="flex justify-end gap-1 border-t border-border-subtle pt-2.5">
                <button
                  type="button"
                  onClick={() => void careerRepository.putNote({ ...n, pinned: !n.pinned }).then(refresh)}
                  aria-label={n.pinned ? 'Unpin note' : 'Pin note'}
                  className={`pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg ${n.pinned ? 'bg-accent-soft text-accent-text' : 'text-text-secondary hover:bg-subtle'}`}
                >
                  <Pin className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void careerRepository
                      .putNote({ ...n, archivedAt: n.archivedAt ? null : new Date().toISOString() })
                      .then(refresh)
                  }
                  aria-label={n.archivedAt ? 'Restore note' : 'Archive note'}
                  className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-subtle"
                >
                  {n.archivedAt ? <ArchiveRestore className="h-3.5 w-3.5" aria-hidden="true" /> : <Archive className="h-3.5 w-3.5" aria-hidden="true" />}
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

      {/* Note Editor Modal */}
      <ModalShell open={editorOpen} onClose={() => setEditorOpen(false)} title={editing ? 'Edit note' : 'New career note'} maxWidthClass="max-w-2xl">
        <form onSubmit={(e) => void handleSave(e)} className="flex flex-col gap-3">
          <input required placeholder="Note title *" value={title} onChange={(e) => setTitle(e.target.value)} className={inputCls} />
          <div className="grid gap-2.5 sm:grid-cols-2">
            <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className={inputCls}>
              <option value="">Uncategorized</option>
              {snapshot.noteCategories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <input placeholder="Tags (comma-separated)" value={tagsText} onChange={(e) => setTagsText(e.target.value)} className={inputCls} />
          </div>

          <textarea
            rows={10}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Write your interview prep, study notes, strategy thoughts, or reflections…"
            className="w-full rounded-2xl border border-border-strong bg-surface px-3.5 py-3 text-base leading-relaxed text-text-primary placeholder:text-text-muted sm:text-sm"
          />

          {/* Link to related Career/Academic records */}
          {linkableRecords.length > 0 ? (
            <div className="flex flex-col gap-2 rounded-2xl bg-subtle p-3">
              <div className="flex gap-2">
                <select value={linkChoice} onChange={(e) => setLinkChoice(e.target.value)} className={inputCls}>
                  <option value="">Link to a goal, skill, course, application, or exam…</option>
                  {linkableRecords.map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}
                </select>
                <button
                  type="button"
                  disabled={!linkChoice}
                  onClick={() => {
                    const match = linkableRecords.find((o) => o.key === linkChoice);
                    if (match && !links.some((l) => l.type === match.type && l.id === match.id)) {
                      setLinks((prev) => [...prev, { type: match.type, id: match.id, label: match.label }]);
                    }
                    setLinkChoice('');
                  }}
                  className="pressable min-h-10 shrink-0 cursor-pointer rounded-xl bg-accent px-3 text-xs font-semibold text-accent-ink disabled:opacity-50"
                >
                  Link
                </button>
              </div>
              {links.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {links.map((l) => (
                    <button
                      key={`${l.type}:${l.id}`}
                      type="button"
                      onClick={() => setLinks((prev) => prev.filter((x) => !(x.type === l.type && x.id === l.id)))}
                      className="cursor-pointer rounded-lg bg-accent-soft px-2 py-1 text-[11px] font-semibold text-accent-text hover:bg-danger-bg hover:text-danger-text"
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
            Pin this note to the top
          </label>

          <div className="flex justify-end gap-2 border-t border-border-subtle pt-3">
            <button type="button" onClick={() => setEditorOpen(false)} className="pressable min-h-10 cursor-pointer rounded-xl border border-border-strong bg-subtle px-4 text-sm font-medium text-text-primary">Cancel</button>
            <button type="submit" disabled={busy} className="pressable min-h-10 cursor-pointer rounded-xl bg-accent px-5 text-sm font-semibold text-accent-ink">{busy ? 'Saving…' : 'Save note'}</button>
          </div>
        </form>
      </ModalShell>

      <TaxonomyManagerModal
        open={catsOpen}
        onClose={() => setCatsOpen(false)}
        title="Manage note categories"
        description="Customize categories for your Career & Academics notes."
        singularLabel="Category"
        items={snapshot.noteCategories.map((c) => ({ id: c.id, name: c.name }))}
        onCreate={async (name) => {
          await careerRepository.createNoteCategory(name);
          await refresh();
        }}
        onRename={async (id, name) => {
          await careerRepository.renameNoteCategory(id, name);
          await refresh();
        }}
        onDelete={async (id) => {
          await careerRepository.deleteNoteCategory(id);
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
            await careerRepository.deleteNote(pendingDelete.id);
            setPendingDelete(null);
            await refresh();
          } finally {
            setBusy(false);
          }
        }}
        title="Delete note?"
        description={`"${pendingDelete?.title ?? ''}" will be permanently removed.`}
        confirmLabel="Delete note"
        busy={busy}
      />
    </div>
  );
}