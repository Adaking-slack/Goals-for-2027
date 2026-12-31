import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  BookOpen,
  History,
  ImagePlus,
  Library,
  Pencil,
  Plus,
  Search,
  Star,
  Trash2,
} from 'lucide-react';
import { ConfirmDialog } from '@/modules/content/components/ConfirmDialog';
import { ModalShell } from '@/modules/content/components/ModalShell';
import { BOOK_STATUS_BADGE_CLASS, BOOK_STATUS_LABELS } from '../constants';
import { knowledgeRepository, makeKnowledgeId } from '../repository';
import { useKnowledge } from '../useKnowledge';
import type { BookReadingStatus, BookRecord } from '../types';

type ViewMode = 'library' | 'history';
type SortMode = 'updated' | 'title' | 'author' | 'completed';

const inputCls =
  'min-h-10 w-full rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary placeholder:text-text-muted sm:text-sm';

export function BooksReadPage() {
  const { snapshot, loading, error, refresh } = useKnowledge();
  const [searchParams, setSearchParams] = useSearchParams();

  const [viewMode, setViewMode] = useState<ViewMode>('library');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [genreFilter, setGenreFilter] = useState('');
  const [ratingFilter, setRatingFilter] = useState('');
  const [sortBy, setSortBy] = useState<SortMode>('updated');

  const [detailBookId, setDetailBookId] = useState<string | null>(() => searchParams.get('book'));
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<BookRecord | null>(null);

  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [coverDataUrl, setCoverDataUrl] = useState('');
  const [dateStarted, setDateStarted] = useState('');
  const [dateCompleted, setDateCompleted] = useState('');
  const [status, setStatus] = useState<BookReadingStatus>('completed');
  const [genre, setGenre] = useState('');
  const [rating, setRating] = useState<string>('');
  const [review, setReview] = useState('');
  const [keyLessons, setKeyLessons] = useState('');
  const [favoriteQuotes, setFavoriteQuotes] = useState('');
  const [tagsText, setTagsText] = useState('');

  const [pendingDelete, setPendingDelete] = useState<BookRecord | null>(null);
  const [busy, setBusy] = useState(false);

  const genres = useMemo(() => {
    const s = new Set<string>();
    for (const b of snapshot.books) if (b.genre.trim()) s.add(b.genre.trim());
    return Array.from(s).sort((a, b) => a.localeCompare(b));
  }, [snapshot.books]);

  const counts = useMemo(
    () => ({
      completed: snapshot.books.filter((b) => b.status === 'completed').length,
      currently_reading: snapshot.books.filter((b) => b.status === 'currently_reading').length,
      want_to_read: snapshot.books.filter((b) => b.status === 'want_to_read').length,
      abandoned: snapshot.books.filter((b) => b.status === 'abandoned').length,
    }),
    [snapshot.books],
  );

  const openEditor = (book: BookRecord | null) => {
    setEditing(book);
    setTitle(book?.title ?? '');
    setAuthor(book?.author ?? '');
    setCoverDataUrl(book?.coverDataUrl ?? '');
    setDateStarted(book?.dateStarted ?? '');
    setDateCompleted(book?.dateCompleted ?? '');
    setStatus(book?.status ?? 'completed');
    setGenre(book?.genre ?? '');
    setRating(book?.rating ? String(book.rating) : '');
    setReview(book?.review ?? '');
    setKeyLessons(book?.keyLessons ?? '');
    setFavoriteQuotes(book?.favoriteQuotes ?? '');
    setTagsText(book?.tags.join(', ') ?? '');
    setEditorOpen(true);
  };

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      openEditor(null);
      const next = new URLSearchParams(searchParams);
      next.delete('new');
      setSearchParams(next, { replace: true });
    }
    const bId = searchParams.get('book');
    if (bId) setDetailBookId(bId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return snapshot.books
      .filter((b) => {
        if (statusFilter && b.status !== statusFilter) return false;
        if (genreFilter && b.genre.trim() !== genreFilter) return false;
        if (ratingFilter && String(b.rating ?? '') !== ratingFilter) return false;
        if (q) {
          const hay = [b.title, b.author, b.genre, b.review, ...b.tags].join(' ').toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        switch (sortBy) {
          case 'title':
            return a.title.localeCompare(b.title);
          case 'author':
            return (a.author || 'zzz').localeCompare(b.author || 'zzz');
          case 'completed':
            return (b.dateCompleted ?? '').localeCompare(a.dateCompleted ?? '');
          case 'updated':
          default:
            return b.updatedAt.localeCompare(a.updatedAt);
        }
      });
  }, [snapshot.books, query, statusFilter, genreFilter, ratingFilter, sortBy]);

  const historyByYear = useMemo(() => {
    const map = new Map<string, BookRecord[]>();
    for (const b of filtered) {
      if (b.status !== 'completed') continue;
      const year = b.dateCompleted ? b.dateCompleted.slice(0, 4) : 'Undated';
      const arr = map.get(year) ?? [];
      arr.push(b);
      map.set(year, arr);
    }
    return Array.from(map.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [filtered]);

  const detailBook = useMemo(
    () => (detailBookId ? snapshot.books.find((b) => b.id === detailBookId) ?? null : null),
    [detailBookId, snapshot.books],
  );

  const handleCoverUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setCoverDataUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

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
      await knowledgeRepository.putBook({
        id: editing?.id ?? makeKnowledgeId('book'),
        title: title.trim(),
        author: author.trim(),
        coverDataUrl,
        dateStarted: dateStarted || null,
        dateCompleted: dateCompleted || null,
        status,
        genre: genre.trim(),
        rating: rating ? Number(rating) : null,
        review,
        keyLessons,
        favoriteQuotes,
        tags,
        links: editing?.links ?? [],
        createdAt: editing?.createdAt ?? now,
        updatedAt: now,
      });
      setEditorOpen(false);
      await refresh();
    } finally {
      setBusy(false);
    }
  };

  const renderStars = (val: number | null) =>
    val ? (
      <span className="inline-flex items-center gap-0.5 text-warning-text" aria-label={`${val} out of 5 stars`}>
        {Array.from({ length: val }).map((_, i) => (
          <Star key={i} className="h-3 w-3 fill-current" aria-hidden="true" />
        ))}
      </span>
    ) : null;

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-5">
      <header className="card-surface flex flex-col gap-4 rounded-3xl p-5 sm:p-7">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex min-w-0 items-start gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-accent-soft text-accent-text shadow-[inset_0_1px_0_rgba(255,255,255,0.78)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]">
              <BookOpen className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h1 className="text-balance text-2xl font-semibold tracking-tight text-text-primary sm:text-3xl">
                Books Read
              </h1>
              <p className="text-pretty max-w-[60ch] text-sm leading-relaxed text-text-secondary sm:text-base">
                Your personal reading library with covers, reviews, key lessons, and favorite
                quotes.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => openEditor(null)}
            className="pressable inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-1.5 self-start rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink hover:bg-accent-hover lg:self-auto"
          >
            <Plus className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
            Add book
          </button>
        </div>
      </header>

      {/* Reading Overview */}
      <ul className="tabular-nums grid grid-cols-2 gap-3 sm:grid-cols-4">
        <li className="card-surface rounded-2xl p-4">
          <p className="text-xs text-text-secondary">Completed</p>
          <p className="mt-1 text-2xl font-semibold text-success-text">{counts.completed}</p>
        </li>
        <li className="card-surface rounded-2xl p-4">
          <p className="text-xs text-text-secondary">Currently reading</p>
          <p className="mt-1 text-2xl font-semibold text-accent-text">{counts.currently_reading}</p>
        </li>
        <li className="card-surface rounded-2xl p-4">
          <p className="text-xs text-text-secondary">Want to read</p>
          <p className="mt-1 text-2xl font-semibold text-text-primary">{counts.want_to_read}</p>
        </li>
        <li className="card-surface rounded-2xl p-4">
          <p className="text-xs text-text-secondary">Abandoned</p>
          <p className="mt-1 text-2xl font-semibold text-warning-text">{counts.abandoned}</p>
        </li>
      </ul>

      {error ? (
        <div role="alert" className="card-surface flex items-center gap-2 rounded-2xl bg-danger-bg p-4 text-sm text-danger-text">
          <AlertCircle className="h-4 w-4" aria-hidden="true" />
          {error}
        </div>
      ) : null}

      {/* Controls */}
      <section className="card-surface flex flex-col gap-3 rounded-3xl p-4 sm:p-5">
        <div className="flex flex-col gap-2.5 lg:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search title or author…"
              aria-label="Search books"
              className="min-h-10 w-full rounded-xl border border-border-subtle bg-surface ps-10 pe-3.5 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <select aria-label="Filter by reading status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="min-h-10 rounded-xl border border-border-subtle bg-surface px-2.5 text-base text-text-primary sm:text-xs">
              <option value="">All statuses</option>
              {Object.entries(BOOK_STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
            {genres.length > 0 ? (
              <select aria-label="Filter by genre" value={genreFilter} onChange={(e) => setGenreFilter(e.target.value)} className="min-h-10 rounded-xl border border-border-subtle bg-surface px-2.5 text-base text-text-primary sm:text-xs">
                <option value="">All genres</option>
                {genres.map((g) => <option key={g} value={g}>{g}</option>)}
              </select>
            ) : null}
            <select aria-label="Filter by rating" value={ratingFilter} onChange={(e) => setRatingFilter(e.target.value)} className="min-h-10 rounded-xl border border-border-subtle bg-surface px-2.5 text-base text-text-primary sm:text-xs">
              <option value="">Any rating</option>
              {[5, 4, 3, 2, 1].map((r) => <option key={r} value={String(r)}>{r} stars</option>)}
            </select>
            <select aria-label="Sort books" value={sortBy} onChange={(e) => setSortBy(e.target.value as SortMode)} className="min-h-10 rounded-xl border border-border-subtle bg-surface px-2.5 text-base text-text-primary sm:text-xs">
              <option value="updated">Recently updated</option>
              <option value="title">Title (A–Z)</option>
              <option value="author">Author (A–Z)</option>
              <option value="completed">Completion date</option>
            </select>
            <div className="inline-flex rounded-xl bg-subtle p-1">
              <button type="button" onClick={() => setViewMode('library')} aria-label="Library view" aria-pressed={viewMode === 'library'} className={`pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg ${viewMode === 'library' ? 'bg-accent-soft text-accent-text' : 'text-text-secondary'}`}>
                <Library className="h-4 w-4" aria-hidden="true" />
              </button>
              <button type="button" onClick={() => setViewMode('history')} aria-label="History by year" aria-pressed={viewMode === 'history'} className={`pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg ${viewMode === 'history' ? 'bg-accent-soft text-accent-text' : 'text-text-secondary'}`}>
                <History className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {loading ? (
        <div className="card-surface rounded-3xl p-6 text-sm text-text-secondary">Loading library…</div>
      ) : viewMode === 'history' ? (
        historyByYear.length === 0 ? (
          <div className="card-surface rounded-3xl p-8 text-center text-sm text-text-secondary">
            No completed books recorded yet.
          </div>
        ) : (
          <div className="flex flex-col gap-5">
            {historyByYear.map(([year, list]) => (
              <section key={year} className="card-surface flex flex-col gap-3 rounded-3xl p-5">
                <h2 className="tabular-nums text-base font-semibold text-text-primary">
                  {year} ({list.length})
                </h2>
                <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {list.map((book) => (
                    <li key={book.id}>
                      <button
                        type="button"
                        onClick={() => setDetailBookId(book.id)}
                        className="pressable flex w-full cursor-pointer items-center gap-3 rounded-2xl bg-subtle p-3 text-start hover:bg-accent-soft"
                      >
                        {book.coverDataUrl ? (
                          <img src={book.coverDataUrl} alt="" className="h-14 w-10 shrink-0 rounded-md object-cover" />
                        ) : (
                          <div className="flex h-14 w-10 shrink-0 items-center justify-center rounded-md bg-surface text-text-muted">
                            <BookOpen className="h-4 w-4" aria-hidden="true" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-text-primary">{book.title}</p>
                          <p className="truncate text-xs text-text-secondary">{book.author || 'Unknown'}</p>
                          <div className="mt-1 flex items-center gap-2">
                            {renderStars(book.rating)}
                            {book.dateCompleted ? (
                              <span className="tabular-nums text-[10px] text-text-muted">{book.dateCompleted}</span>
                            ) : null}
                          </div>
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )
      ) : filtered.length === 0 ? (
        <div className="card-surface flex flex-col items-center gap-3 rounded-3xl px-6 py-12 text-center">
          <BookOpen className="h-8 w-8 text-text-muted" strokeWidth={1.5} aria-hidden="true" />
          <p className="text-base font-semibold text-text-primary">
            {snapshot.books.length === 0 ? 'Your reading library is empty' : 'No matching books'}
          </p>
          {snapshot.books.length === 0 ? (
            <button type="button" onClick={() => openEditor(null)} className="pressable inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink">
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add first book
            </button>
          ) : null}
        </div>
      ) : (
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {filtered.map((book) => (
            <li key={book.id}>
              <button
                type="button"
                onClick={() => setDetailBookId(book.id)}
                className="pressable card-surface flex h-full w-full cursor-pointer flex-col overflow-hidden rounded-3xl text-start hover:bg-accent-soft/40"
              >
                <div className="relative aspect-[3/4] w-full bg-subtle">
                  {book.coverDataUrl ? (
                    <img src={book.coverDataUrl} alt={book.title} className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-4 text-center text-text-muted">
                      <BookOpen className="h-8 w-8" strokeWidth={1.25} aria-hidden="true" />
                      <span className="line-clamp-3 text-xs font-semibold text-text-secondary">{book.title}</span>
                    </div>
                  )}
                </div>
                <div className="flex flex-1 flex-col justify-between gap-2 p-3.5">
                  <div>
                    <h3 className="line-clamp-1 text-sm font-semibold text-text-primary">{book.title}</h3>
                    <p className="line-clamp-1 text-xs text-text-secondary">{book.author || 'Unknown author'}</p>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${BOOK_STATUS_BADGE_CLASS[book.status]}`}>
                      {BOOK_STATUS_LABELS[book.status]}
                    </span>
                    {renderStars(book.rating)}
                  </div>
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}

      {/* Book Detail View Modal */}
      <ModalShell
        open={Boolean(detailBook)}
        onClose={() => {
          setDetailBookId(null);
          if (searchParams.has('book')) {
            const next = new URLSearchParams(searchParams);
            next.delete('book');
            setSearchParams(next, { replace: true });
          }
        }}
        title={detailBook?.title ?? ''}
        description={detailBook?.author || undefined}
        maxWidthClass="max-w-2xl"
      >
        {detailBook ? (
          <div className="flex flex-col gap-5">
            <div className="flex flex-col gap-4 sm:flex-row">
              {detailBook.coverDataUrl ? (
                <img src={detailBook.coverDataUrl} alt={detailBook.title} className="h-44 w-32 shrink-0 rounded-2xl object-cover" />
              ) : (
                <div className="flex h-44 w-32 shrink-0 items-center justify-center rounded-2xl bg-subtle text-text-muted">
                  <BookOpen className="h-8 w-8" aria-hidden="true" />
                </div>
              )}
              <div className="flex flex-col gap-2 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`rounded-full px-3 py-1 text-xs font-semibold ${BOOK_STATUS_BADGE_CLASS[detailBook.status]}`}>
                    {BOOK_STATUS_LABELS[detailBook.status]}
                  </span>
                  {renderStars(detailBook.rating)}
                </div>
                {detailBook.genre ? <p className="text-text-secondary">Genre: <strong className="text-text-primary">{detailBook.genre}</strong></p> : null}
                <p className="tabular-nums text-xs text-text-muted">
                  {detailBook.dateStarted ? `Started ${detailBook.dateStarted}` : ''}
                  {detailBook.dateCompleted ? ` · Completed ${detailBook.dateCompleted}` : ''}
                </p>
                {detailBook.tags.length > 0 ? (
                  <div className="flex flex-wrap gap-1">
                    {detailBook.tags.map((t) => (
                      <span key={t} className="rounded-lg bg-subtle px-2 py-0.5 text-[11px] text-text-secondary">#{t}</span>
                    ))}
                  </div>
                ) : null}
              </div>
            </div>

            {detailBook.review ? (
              <div className="rounded-2xl bg-subtle p-4">
                <h3 className="text-xs font-semibold text-text-secondary">Personal review</h3>
                <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-text-primary">{detailBook.review}</p>
              </div>
            ) : null}
            {detailBook.keyLessons ? (
              <div className="rounded-2xl bg-subtle p-4">
                <h3 className="text-xs font-semibold text-text-secondary">Key lessons & takeaways</h3>
                <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-text-primary">{detailBook.keyLessons}</p>
              </div>
            ) : null}
            {detailBook.favoriteQuotes ? (
              <div className="rounded-2xl bg-subtle p-4">
                <h3 className="text-xs font-semibold text-text-secondary">Favorite quotes</h3>
                <p className="mt-1 whitespace-pre-wrap text-sm italic leading-relaxed text-text-primary">{detailBook.favoriteQuotes}</p>
              </div>
            ) : null}

            <div className="flex justify-between gap-2 border-t border-border-subtle pt-4">
              <button
                type="button"
                onClick={() => {
                  const b = detailBook;
                  setDetailBookId(null);
                  openEditor(b);
                }}
                className="pressable inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-accent px-4 text-xs font-semibold text-accent-ink"
              >
                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                Edit book
              </button>
              <button
                type="button"
                onClick={() => {
                  setPendingDelete(detailBook);
                  setDetailBookId(null);
                }}
                className="pressable inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-danger-bg px-3.5 text-xs font-semibold text-danger-text"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Delete
              </button>
            </div>
          </div>
        ) : null}
      </ModalShell>

      {/* Add/Edit Book Modal */}
      <ModalShell open={editorOpen} onClose={() => setEditorOpen(false)} title={editing ? 'Edit book' : 'Add book'} maxWidthClass="max-w-2xl">
        <form onSubmit={(e) => void handleSave(e)} className="flex flex-col gap-3">
          <div className="grid gap-2.5 sm:grid-cols-2">
            <input required placeholder="Book title *" value={title} onChange={(e) => setTitle(e.target.value)} className={inputCls} />
            <input placeholder="Author" value={author} onChange={(e) => setAuthor(e.target.value)} className={inputCls} />
          </div>

          <div className="grid gap-2.5 sm:grid-cols-3">
            <select aria-label="Reading status" value={status} onChange={(e) => setStatus(e.target.value as BookReadingStatus)} className={inputCls}>
              {Object.entries(BOOK_STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
            <input placeholder="Genre / category" value={genre} onChange={(e) => setGenre(e.target.value)} className={inputCls} />
            <select aria-label="Personal rating" value={rating} onChange={(e) => setRating(e.target.value)} className={inputCls}>
              <option value="">No rating</option>
              {[5, 4, 3, 2, 1].map((n) => <option key={n} value={String(n)}>{n} / 5 stars</option>)}
            </select>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-[11px] text-text-muted">Date started<input type="date" value={dateStarted} onChange={(e) => setDateStarted(e.target.value)} className={inputCls} /></label>
            <label className="flex flex-col gap-1 text-[11px] text-text-muted">Date completed<input type="date" value={dateCompleted} onChange={(e) => setDateCompleted(e.target.value)} className={inputCls} /></label>
          </div>

          {/* Cover Upload */}
          <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-subtle p-3">
            {coverDataUrl ? (
              <img src={coverDataUrl} alt="" className="h-16 w-12 rounded-lg object-cover" />
            ) : null}
            <label className="pressable inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-surface px-3 text-xs font-semibold text-text-primary hover:bg-accent-soft">
              <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
              {coverDataUrl ? 'Replace cover' : 'Upload cover image'}
              <input type="file" accept="image/*" onChange={handleCoverUpload} className="sr-only" />
            </label>
            {coverDataUrl ? (
              <button type="button" onClick={() => setCoverDataUrl('')} className="cursor-pointer text-xs text-danger-text hover:underline">
                Remove cover
              </button>
            ) : null}
          </div>

          <textarea rows={3} placeholder="Personal review or thoughts" value={review} onChange={(e) => setReview(e.target.value)} className="w-full rounded-xl border border-border-strong bg-surface px-3 py-2 text-base text-text-primary sm:text-sm" />
          <textarea rows={3} placeholder="Key lessons or takeaways" value={keyLessons} onChange={(e) => setKeyLessons(e.target.value)} className="w-full rounded-xl border border-border-strong bg-surface px-3 py-2 text-base text-text-primary sm:text-sm" />
          <textarea rows={2} placeholder="Favorite quotes" value={favoriteQuotes} onChange={(e) => setFavoriteQuotes(e.target.value)} className="w-full rounded-xl border border-border-strong bg-surface px-3 py-2 text-base text-text-primary sm:text-sm" />
          <input placeholder="Tags (comma-separated, optional)" value={tagsText} onChange={(e) => setTagsText(e.target.value)} className={inputCls} />

          <div className="flex justify-end gap-2 border-t border-border-subtle pt-3">
            <button type="button" onClick={() => setEditorOpen(false)} className="pressable min-h-10 cursor-pointer rounded-xl border border-border-strong bg-subtle px-4 text-sm font-medium text-text-primary">Cancel</button>
            <button type="submit" disabled={busy || !title.trim()} className="pressable min-h-10 cursor-pointer rounded-xl bg-accent px-5 text-sm font-semibold text-accent-ink disabled:opacity-50">
              {busy ? 'Saving…' : 'Save book'}
            </button>
          </div>
        </form>
      </ModalShell>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onClose={() => setPendingDelete(null)}
        onConfirm={async () => {
          if (!pendingDelete) return;
          setBusy(true);
          try {
            await knowledgeRepository.deleteBook(pendingDelete.id);
            setPendingDelete(null);
            await refresh();
          } finally {
            setBusy(false);
          }
        }}
        title="Delete book?"
        description={`Permanently delete "${pendingDelete?.title ?? ''}" from your reading library?`}
        confirmLabel="Delete book"
        busy={busy}
      />
    </div>
  );
}