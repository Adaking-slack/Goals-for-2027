import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Feather,
  List,
  Pencil,
  Pin,
  Plus,
  Search,
  Sparkles,
  Tags,
  Trash2,
} from 'lucide-react';
import { ConfirmDialog } from '@/modules/content/components/ConfirmDialog';
import { ModalShell } from '@/modules/content/components/ModalShell';
import { TaxonomyManagerModal } from '@/modules/content/components/TaxonomyManagerModal';
import { JOURNAL_MOOD_LABELS, REFLECTION_PROMPTS } from '../constants';
import {
  knowledgeRepository,
  makeKnowledgeId,
  nowLocalDateTimeInput,
} from '../repository';
import { useKnowledge } from '../useKnowledge';
import type { JournalEntry, JournalMood, KnowledgeLink } from '../types';

type ViewMode = 'list' | 'calendar';

const inputCls =
  'min-h-10 w-full rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary placeholder:text-text-muted sm:text-sm';

function fmtDateTime(dtLocal: string): string {
  const d = new Date(dtLocal);
  if (Number.isNaN(d.getTime())) return dtLocal.replace('T', ' ');
  return new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(d);
}

export function JournalingPage() {
  const { snapshot, loading, error, refresh } = useKnowledge();
  const [searchParams, setSearchParams] = useSearchParams();

  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [moodFilter, setMoodFilter] = useState('');
  const [tagFilter, setTagFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('');

  // Calendar cursor
  const [calYear, setCalYear] = useState(() => new Date().getFullYear());
  const [calMonth, setCalMonth] = useState(() => new Date().getMonth());

  // Reading view
  const [readingEntryId, setReadingEntryId] = useState<string | null>(
    () => searchParams.get('entry'),
  );

  // Editor modal
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<JournalEntry | null>(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [entryDateTime, setEntryDateTime] = useState(nowLocalDateTimeInput());
  const [categoryId, setCategoryId] = useState('');
  const [mood, setMood] = useState<'' | JournalMood>('');
  const [tagsText, setTagsText] = useState('');
  const [promptUsed, setPromptUsed] = useState('');
  const [showPrompts, setShowPrompts] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [links, setLinks] = useState<KnowledgeLink[]>([]);
  const [linkChoice, setLinkChoice] = useState('');

  const [catsOpen, setCatsOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<JournalEntry | null>(null);
  const [busy, setBusy] = useState(false);

  const catById = useMemo(
    () => new Map(snapshot.journalCategories.map((c) => [c.id, c.name])),
    [snapshot.journalCategories],
  );

  const allTags = useMemo(() => {
    const s = new Set<string>();
    for (const e of snapshot.journalEntries) for (const t of e.tags) s.add(t);
    return Array.from(s).sort((a, b) => a.localeCompare(b));
  }, [snapshot.journalEntries]);

  const linkableItems = useMemo(
    () => [
      ...snapshot.randomNotes.map((n) => ({
        key: `note:${n.id}`,
        kind: 'note' as const,
        id: n.id,
        label: `Note: ${n.title || 'Untitled'}`,
      })),
      ...snapshot.books.map((b) => ({
        key: `book:${b.id}`,
        kind: 'book' as const,
        id: b.id,
        label: `Book: ${b.title}`,
      })),
    ],
    [snapshot.randomNotes, snapshot.books],
  );

  const openEditor = (entry: JournalEntry | null, presetDate?: string) => {
    setEditing(entry);
    setTitle(entry?.title ?? '');
    setContent(entry?.content ?? '');
    setEntryDateTime(
      entry?.entryDateTime ??
        (presetDate ? `${presetDate}T${nowLocalDateTimeInput().slice(11)}` : nowLocalDateTimeInput()),
    );
    setCategoryId(entry?.categoryId ?? snapshot.journalCategories[0]?.id ?? '');
    setMood(entry?.mood ?? '');
    setTagsText(entry?.tags.join(', ') ?? '');
    setPromptUsed(entry?.promptUsed ?? '');
    setShowPrompts(false);
    setPinned(entry?.pinned ?? false);
    setLinks(entry?.links ?? []);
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
    const id = searchParams.get('entry');
    if (id) setReadingEntryId(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return snapshot.journalEntries
      .filter((e) => {
        if (categoryFilter && e.categoryId !== categoryFilter) return false;
        if (moodFilter && e.mood !== moodFilter) return false;
        if (tagFilter && !e.tags.includes(tagFilter)) return false;
        if (dateFilter && !e.entryDateTime.startsWith(dateFilter)) return false;
        if (q) {
          const hay = [e.title, e.content, ...e.tags].join(' ').toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return b.entryDateTime.localeCompare(a.entryDateTime);
      });
  }, [snapshot.journalEntries, query, categoryFilter, moodFilter, tagFilter, dateFilter]);

  const readingEntry = useMemo(
    () =>
      readingEntryId
        ? snapshot.journalEntries.find((e) => e.id === readingEntryId) ?? null
        : null,
    [readingEntryId, snapshot.journalEntries],
  );

  // Calendar grid
  const calCells = useMemo(() => {
    const first = new Date(calYear, calMonth, 1);
    const start = new Date(calYear, calMonth, 1 - first.getDay());
    return Array.from({ length: 42 }, (_, idx) => {
      const dt = new Date(start.getFullYear(), start.getMonth(), start.getDate() + idx);
      const iso = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
        dt.getDate(),
      ).padStart(2, '0')}`;
      const entries = filtered.filter((e) => e.entryDateTime.startsWith(iso));
      return { iso, day: dt.getDate(), inMonth: dt.getMonth() === calMonth, entries };
    });
  }, [calYear, calMonth, filtered]);

  const calLabel = new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' }).format(
    new Date(calYear, calMonth, 1),
  );

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!content.trim() && !title.trim()) return;
    const now = new Date().toISOString();
    const tags = tagsText
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    setBusy(true);
    try {
      const entry: JournalEntry = {
        id: editing?.id ?? makeKnowledgeId('jrnl'),
        title: title.trim(),
        content,
        entryDateTime: entryDateTime || nowLocalDateTimeInput(),
        categoryId: categoryId || null,
        tags,
        mood: mood || null,
        promptUsed,
        pinned,
        links,
        createdAt: editing?.createdAt ?? now,
        updatedAt: now,
      };
      await knowledgeRepository.putJournalEntry(entry);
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
              <Feather className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h1 className="text-balance text-2xl font-semibold tracking-tight text-text-primary sm:text-3xl">
                Journaling & Reflection
              </h1>
              <p className="text-pretty max-w-[60ch] text-sm leading-relaxed text-text-secondary sm:text-base">
                Write freely about your thoughts, experiences, and lessons—use optional prompts
                only when you want inspiration.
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
              New entry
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

      {/* Filters & View Toggle */}
      <section className="card-surface flex flex-col gap-3 rounded-3xl p-4 sm:p-5">
        <div className="flex flex-col gap-2.5 lg:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search journal entries…"
              aria-label="Search journal entries"
              className="min-h-10 w-full rounded-xl border border-border-subtle bg-surface ps-10 pe-3.5 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <select aria-label="Filter by category" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="min-h-10 rounded-xl border border-border-subtle bg-surface px-2.5 text-base text-text-primary sm:text-xs">
              <option value="">All categories</option>
              {snapshot.journalCategories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <select aria-label="Filter by mood" value={moodFilter} onChange={(e) => setMoodFilter(e.target.value)} className="min-h-10 rounded-xl border border-border-subtle bg-surface px-2.5 text-base text-text-primary sm:text-xs">
              <option value="">All moods</option>
              {Object.entries(JOURNAL_MOOD_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
            {allTags.length > 0 ? (
              <select aria-label="Filter by tag" value={tagFilter} onChange={(e) => setTagFilter(e.target.value)} className="min-h-10 rounded-xl border border-border-subtle bg-surface px-2.5 text-base text-text-primary sm:text-xs">
                <option value="">All tags</option>
                {allTags.map((t) => <option key={t} value={t}>#{t}</option>)}
              </select>
            ) : null}
            <input type="date" aria-label="Filter by date" value={dateFilter} onChange={(e) => setDateFilter(e.target.value)} className="min-h-10 rounded-xl border border-border-subtle bg-surface px-2.5 text-base text-text-primary sm:text-xs" />

            <div className="inline-flex rounded-xl bg-subtle p-1">
              <button type="button" onClick={() => setViewMode('list')} aria-label="List view" aria-pressed={viewMode === 'list'} className={`pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg ${viewMode === 'list' ? 'bg-accent-soft text-accent-text' : 'text-text-secondary'}`}>
                <List className="h-4 w-4" aria-hidden="true" />
              </button>
              <button type="button" onClick={() => setViewMode('calendar')} aria-label="Calendar view" aria-pressed={viewMode === 'calendar'} className={`pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg ${viewMode === 'calendar' ? 'bg-accent-soft text-accent-text' : 'text-text-secondary'}`}>
                <CalendarDays className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {loading ? (
        <div className="card-surface rounded-3xl p-6 text-sm text-text-secondary">Loading journal…</div>
      ) : viewMode === 'calendar' ? (
        <section className="card-surface flex flex-col gap-3 rounded-3xl p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                if (calMonth === 0) {
                  setCalMonth(11);
                  setCalYear((y) => y - 1);
                } else setCalMonth((m) => m - 1);
              }}
              aria-label="Previous month"
              className="pressable inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl bg-subtle text-text-primary"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <h2 className="text-base font-semibold text-text-primary">{calLabel}</h2>
            <button
              type="button"
              onClick={() => {
                if (calMonth === 11) {
                  setCalMonth(0);
                  setCalYear((y) => y + 1);
                } else setCalMonth((m) => m + 1);
              }}
              aria-label="Next month"
              className="pressable inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl bg-subtle text-text-primary"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-text-muted">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => <span key={d}>{d}</span>)}
          </div>
          <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
            {calCells.map((cell) => (
              <div
                key={cell.iso}
                className={`flex min-h-16 flex-col gap-1 rounded-xl p-1.5 sm:min-h-20 ${cell.inMonth ? 'bg-subtle' : 'bg-subtle/35 opacity-55'}`}
              >
                <div className="flex items-center justify-between">
                  <span className="tabular-nums text-[11px] font-semibold text-text-primary">{cell.day}</span>
                  <button
                    type="button"
                    onClick={() => openEditor(null, cell.iso)}
                    aria-label={`Add entry on ${cell.iso}`}
                    className="cursor-pointer text-[11px] text-text-muted hover:text-accent-text"
                  >
                    +
                  </button>
                </div>
                {cell.entries.slice(0, 2).map((en) => (
                  <button
                    key={en.id}
                    type="button"
                    onClick={() => setReadingEntryId(en.id)}
                    className="cursor-pointer truncate rounded bg-accent-soft px-1.5 py-0.5 text-start text-[10px] font-semibold text-accent-text"
                  >
                    {en.title || 'Entry'}
                  </button>
                ))}
                {cell.entries.length > 2 ? (
                  <span className="text-[9px] text-text-muted">+{cell.entries.length - 2}</span>
                ) : null}
              </div>
            ))}
          </div>
        </section>
      ) : filtered.length === 0 ? (
        <div className="card-surface flex flex-col items-center gap-3 rounded-3xl px-6 py-12 text-center">
          <Feather className="h-8 w-8 text-text-muted" strokeWidth={1.5} aria-hidden="true" />
          <p className="text-base font-semibold text-text-primary">
            {snapshot.journalEntries.length === 0 ? 'Your journal is ready' : 'No matching entries'}
          </p>
          <p className="max-w-md text-sm text-text-secondary">
            Capture a thought, experience, or reflection—titles, moods, and prompts are all optional.
          </p>
          {snapshot.journalEntries.length === 0 ? (
            <button type="button" onClick={() => openEditor(null)} className="pressable inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink">
              <Plus className="h-4 w-4" aria-hidden="true" />
              Write first entry
            </button>
          ) : null}
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {filtered.map((entry) => (
            <li key={entry.id} className="card-surface flex flex-col gap-3 rounded-3xl p-5 sm:p-6">
              <button
                type="button"
                onClick={() => setReadingEntryId(entry.id)}
                className="flex cursor-pointer flex-col gap-1.5 text-start"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-lg font-semibold text-text-primary">
                      {entry.title || 'Untitled entry'}
                    </h3>
                    <p className="tabular-nums text-xs text-text-muted">
                      {fmtDateTime(entry.entryDateTime)}
                      {entry.categoryId && catById.get(entry.categoryId)
                        ? ` · ${catById.get(entry.categoryId)}`
                        : ''}
                      {entry.mood ? ` · ${JOURNAL_MOOD_LABELS[entry.mood]}` : ''}
                    </p>
                  </div>
                  {entry.pinned ? <Pin className="h-4 w-4 shrink-0 text-accent-text" aria-hidden="true" /> : null}
                </div>
                {entry.content ? (
                  <p className="line-clamp-3 whitespace-pre-wrap text-sm leading-relaxed text-text-secondary">
                    {entry.content}
                  </p>
                ) : null}
                {entry.tags.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {entry.tags.map((t) => (
                      <span key={t} className="rounded-lg bg-subtle px-2 py-0.5 text-[11px] font-medium text-text-secondary">
                        #{t}
                      </span>
                    ))}
                  </div>
                ) : null}
              </button>

              <div className="flex justify-end gap-1 border-t border-border-subtle pt-2.5">
                <button
                  type="button"
                  onClick={() =>
                    void knowledgeRepository
                      .putJournalEntry({ ...entry, pinned: !entry.pinned })
                      .then(refresh)
                  }
                  aria-label={entry.pinned ? 'Unpin entry' : 'Pin entry'}
                  className={`pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg ${entry.pinned ? 'bg-accent-soft text-accent-text' : 'text-text-secondary hover:bg-subtle'}`}
                >
                  <Pin className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => openEditor(entry)}
                  aria-label="Edit entry"
                  className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-subtle"
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setPendingDelete(entry)}
                  aria-label="Delete entry"
                  className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-danger-bg hover:text-danger-text"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {/* Comfortable Reading View Modal */}
      <ModalShell
        open={Boolean(readingEntry)}
        onClose={() => {
          setReadingEntryId(null);
          if (searchParams.has('entry')) {
            const next = new URLSearchParams(searchParams);
            next.delete('entry');
            setSearchParams(next, { replace: true });
          }
        }}
        title={readingEntry?.title || 'Journal entry'}
        description={readingEntry ? fmtDateTime(readingEntry.entryDateTime) : ''}
        maxWidthClass="max-w-2xl"
      >
        {readingEntry ? (
          <article className="flex flex-col gap-4">
            <div className="flex flex-wrap gap-2 text-xs">
              {readingEntry.categoryId && catById.get(readingEntry.categoryId) ? (
                <span className="rounded-full bg-subtle px-3 py-1 font-medium text-text-secondary">
                  {catById.get(readingEntry.categoryId)}
                </span>
              ) : null}
              {readingEntry.mood ? (
                <span className="rounded-full bg-accent-soft px-3 py-1 font-semibold text-accent-text">
                  Mood: {JOURNAL_MOOD_LABELS[readingEntry.mood]}
                </span>
              ) : null}
            </div>
            {readingEntry.promptUsed ? (
              <p className="rounded-2xl bg-subtle px-4 py-3 text-xs italic text-text-secondary">
                Prompt: {readingEntry.promptUsed}
              </p>
            ) : null}
            <p className="max-w-[65ch] whitespace-pre-wrap text-base leading-relaxed text-text-primary">
              {readingEntry.content}
            </p>
            {readingEntry.tags.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {readingEntry.tags.map((t) => (
                  <span key={t} className="rounded-lg bg-subtle px-2.5 py-0.5 text-xs text-text-secondary">
                    #{t}
                  </span>
                ))}
              </div>
            ) : null}
            {readingEntry.links.length > 0 ? (
              <div className="flex flex-wrap gap-1.5 border-t border-border-subtle pt-3">
                {readingEntry.links.map((l) => (
                  <span key={`${l.kind}:${l.id}`} className="rounded-lg bg-accent-soft px-2.5 py-1 text-xs font-semibold text-accent-text">
                    {l.label}
                  </span>
                ))}
              </div>
            ) : null}
            <div className="flex justify-between gap-2 border-t border-border-subtle pt-4">
              <button
                type="button"
                onClick={() => {
                  const e = readingEntry;
                  setReadingEntryId(null);
                  openEditor(e);
                }}
                className="pressable inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-accent px-4 text-xs font-semibold text-accent-ink"
              >
                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                Edit entry
              </button>
              <button
                type="button"
                onClick={() => {
                  setPendingDelete(readingEntry);
                  setReadingEntryId(null);
                }}
                className="pressable inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-danger-bg px-3.5 text-xs font-semibold text-danger-text"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Delete
              </button>
            </div>
          </article>
        ) : null}
      </ModalShell>

      {/* Distraction-free Journal Editor Modal */}
      <ModalShell
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        title={editing ? 'Edit journal entry' : 'New journal entry'}
        maxWidthClass="max-w-3xl"
      >
        <form onSubmit={(e) => void handleSave(e)} className="flex flex-col gap-3.5">
          <input
            placeholder="Title (optional)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="min-h-11 w-full rounded-xl border border-border-strong bg-surface px-3.5 text-base font-medium text-text-primary placeholder:text-text-muted"
          />

          <div className="grid gap-2.5 sm:grid-cols-3">
            <input
              type="datetime-local"
              aria-label="Entry date and time"
              value={entryDateTime}
              onChange={(e) => setEntryDateTime(e.target.value)}
              className={inputCls}
            />
            <select aria-label="Category" value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className={inputCls}>
              <option value="">No category</option>
              {snapshot.journalCategories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <select aria-label="Mood (optional)" value={mood} onChange={(e) => setMood(e.target.value as '' | JournalMood)} className={inputCls}>
              <option value="">Mood (optional)</option>
              {Object.entries(JOURNAL_MOOD_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>

          <button
            type="button"
            onClick={() => setShowPrompts((v) => !v)}
            className="pressable inline-flex w-fit cursor-pointer items-center gap-1.5 rounded-xl bg-subtle px-3 py-1.5 text-xs font-semibold text-accent-text hover:bg-accent-soft"
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            {showPrompts ? 'Hide reflection prompts' : 'Need a reflection prompt? (optional)'}
          </button>

          {showPrompts ? (
            <div className="flex flex-wrap gap-1.5 rounded-2xl bg-subtle p-3">
              {REFLECTION_PROMPTS.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => {
                    setPromptUsed(p);
                    setContent((prev) => (prev ? `${prev}\n\n${p}\n` : `${p}\n`));
                    setShowPrompts(false);
                  }}
                  className="pressable cursor-pointer rounded-xl bg-surface px-3 py-1.5 text-start text-xs text-text-primary hover:bg-accent-soft hover:text-accent-text"
                >
                  {p}
                </button>
              ))}
            </div>
          ) : null}

          <textarea
            rows={12}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Write freely…"
            className="w-full rounded-2xl border border-border-strong bg-surface px-4 py-3 text-base leading-relaxed text-text-primary placeholder:text-text-muted"
          />

          <input
            placeholder="Tags (comma-separated, optional)"
            value={tagsText}
            onChange={(e) => setTagsText(e.target.value)}
            className={inputCls}
          />

          {linkableItems.length > 0 ? (
            <div className="flex flex-col gap-2 rounded-2xl bg-subtle p-3">
              <div className="flex gap-2">
                <select value={linkChoice} onChange={(e) => setLinkChoice(e.target.value)} className={inputCls}>
                  <option value="">Link a note or book (optional)…</option>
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
            Pin this entry
          </label>

          <div className="flex justify-end gap-2 border-t border-border-subtle pt-3">
            <button type="button" onClick={() => setEditorOpen(false)} className="pressable min-h-10 cursor-pointer rounded-xl border border-border-strong bg-subtle px-4 text-sm font-medium text-text-primary">Cancel</button>
            <button type="submit" disabled={busy || (!content.trim() && !title.trim())} className="pressable min-h-10 cursor-pointer rounded-xl bg-accent px-5 text-sm font-semibold text-accent-ink disabled:opacity-50">
              {busy ? 'Saving…' : 'Save entry'}
            </button>
          </div>
        </form>
      </ModalShell>

      <TaxonomyManagerModal
        open={catsOpen}
        onClose={() => setCatsOpen(false)}
        title="Manage journal categories"
        description="Customize categories for your journal entries."
        singularLabel="Category"
        items={snapshot.journalCategories.map((c) => ({ id: c.id, name: c.name }))}
        onCreate={async (name) => {
          await knowledgeRepository.createJournalCategory(name);
          await refresh();
        }}
        onRename={async (id, name) => {
          await knowledgeRepository.renameJournalCategory(id, name);
          await refresh();
        }}
        onDelete={async (id) => {
          await knowledgeRepository.deleteJournalCategory(id);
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
            await knowledgeRepository.deleteJournalEntry(pendingDelete.id);
            setPendingDelete(null);
            await refresh();
          } finally {
            setBusy(false);
          }
        }}
        title="Delete journal entry?"
        description="This entry will be permanently deleted."
        confirmLabel="Delete entry"
        busy={busy}
      />
    </div>
  );
}