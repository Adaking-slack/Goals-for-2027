import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  Feather,
  Plus,
  StickyNote,
} from 'lucide-react';
import { BOOK_STATUS_BADGE_CLASS, BOOK_STATUS_LABELS } from './constants';
import { useKnowledge } from './useKnowledge';

export function KnowledgeDashboardPage() {
  const { snapshot, loading, error, refresh } = useKnowledge();

  const booksCompleted = useMemo(
    () => snapshot.books.filter((b) => b.status === 'completed').length,
    [snapshot.books],
  );

  const recentActivity = useMemo(() => {
    const items = [
      ...snapshot.journalEntries.map((e) => ({
        id: `j-${e.id}`,
        title: e.title || 'Untitled journal entry',
        kind: 'Journal',
        preview: e.content,
        updatedAt: e.updatedAt,
        to: `/knowledge/journal?entry=${encodeURIComponent(e.id)}`,
      })),
      ...snapshot.randomNotes.map((n) => ({
        id: `n-${n.id}`,
        title: n.title || 'Untitled note',
        kind: 'Note',
        preview: n.content,
        updatedAt: n.updatedAt,
        to: `/knowledge/notes?note=${encodeURIComponent(n.id)}`,
      })),
      ...snapshot.books.map((b) => ({
        id: `b-${b.id}`,
        title: b.title,
        kind: 'Book',
        preview: b.author ? `by ${b.author}` : '',
        updatedAt: b.updatedAt,
        to: `/knowledge/books?book=${encodeURIComponent(b.id)}`,
      })),
    ];
    return items.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 8);
  }, [snapshot]);

  const recentBooks = useMemo(
    () =>
      [...snapshot.books]
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .slice(0, 4),
    [snapshot.books],
  );

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      {/* Header */}
      <header className="card-surface flex flex-col gap-4 rounded-3xl p-5 sm:p-7">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex min-w-0 items-start gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-accent-soft text-accent-text shadow-[inset_0_1px_0_rgba(255,255,255,0.78)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]">
              <BookOpen className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h1 className="text-balance text-2xl font-semibold tracking-tight text-text-primary sm:text-3xl">
                Personal Knowledge
              </h1>
              <p className="text-pretty max-w-[60ch] text-sm leading-relaxed text-text-secondary sm:text-base">
                A calm space for journaling, capturing quick random notes, and keeping a personal
                record of books you&apos;ve read.
              </p>
            </div>
          </div>
        </div>

        {/* Quick Actions */}
        <nav aria-label="Personal Knowledge quick actions" className="flex flex-wrap gap-2.5 border-t border-border-subtle pt-4">
          <Link
            to="/knowledge/journal?new=1"
            className="pressable inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink hover:bg-accent-hover"
          >
            <Plus className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
            New journal entry
          </Link>
          <Link
            to="/knowledge/notes?new=1"
            className="pressable inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-border-strong bg-subtle px-4 text-sm font-medium text-text-primary hover:bg-accent-soft hover:text-accent-text"
          >
            <StickyNote className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            Add random note
          </Link>
          <Link
            to="/knowledge/books?new=1"
            className="pressable inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-border-strong bg-subtle px-4 text-sm font-medium text-text-primary hover:bg-accent-soft hover:text-accent-text"
          >
            <BookOpen className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            Add book
          </Link>
        </nav>
      </header>

      {error ? (
        <div
          role="alert"
          className="card-surface flex flex-col gap-3 rounded-2xl border-danger-text/30 bg-danger-bg p-5 sm:flex-row sm:items-center sm:justify-between"
        >
          <span className="inline-flex items-start gap-2.5 text-sm text-danger-text">
            <AlertCircle className="mt-0.5 h-4.5 w-4.5 shrink-0" aria-hidden="true" />
            {error}
          </span>
          <button
            type="button"
            onClick={() => void refresh()}
            className="pressable min-h-10 cursor-pointer rounded-xl bg-danger-solid px-4 text-sm font-semibold text-white"
          >
            Try again
          </button>
        </div>
      ) : null}

      {/* Simple Summary Cards (clean, uncluttered) */}
      <section aria-label="Personal Knowledge overview">
        <ul className="grid gap-4 sm:grid-cols-3">
          <li>
            <Link
              to="/knowledge/journal"
              className="pressable card-surface flex flex-col gap-3 rounded-3xl p-5 hover:bg-accent-soft/50 sm:p-6"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-accent-soft text-accent-text">
                  <Feather className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                </span>
                <ArrowRight className="h-4 w-4 text-text-muted" aria-hidden="true" />
              </div>
              <div>
                <p className="text-xs font-medium text-text-secondary">Journal Entries</p>
                <p className="tabular-nums mt-0.5 text-3xl font-semibold tracking-tight text-text-primary">
                  {loading ? '—' : snapshot.journalEntries.length}
                </p>
              </div>
            </Link>
          </li>

          <li>
            <Link
              to="/knowledge/notes"
              className="pressable card-surface flex flex-col gap-3 rounded-3xl p-5 hover:bg-accent-soft/50 sm:p-6"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-accent-soft text-accent-text">
                  <StickyNote className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                </span>
                <ArrowRight className="h-4 w-4 text-text-muted" aria-hidden="true" />
              </div>
              <div>
                <p className="text-xs font-medium text-text-secondary">Notes</p>
                <p className="tabular-nums mt-0.5 text-3xl font-semibold tracking-tight text-text-primary">
                  {loading ? '—' : snapshot.randomNotes.length}
                </p>
              </div>
            </Link>
          </li>

          <li>
            <Link
              to="/knowledge/books"
              className="pressable card-surface flex flex-col gap-3 rounded-3xl p-5 hover:bg-accent-soft/50 sm:p-6"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-accent-soft text-accent-text">
                  <BookOpen className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                </span>
                <ArrowRight className="h-4 w-4 text-text-muted" aria-hidden="true" />
              </div>
              <div>
                <p className="text-xs font-medium text-text-secondary">Books Read</p>
                <p className="tabular-nums mt-0.5 text-3xl font-semibold tracking-tight text-text-primary">
                  {loading ? '—' : booksCompleted}
                </p>
              </div>
            </Link>
          </li>
        </ul>
      </section>

      {/* Recent Activity & Recently Updated Books */}
      <div className="grid gap-5 lg:grid-cols-12">
        <section
          aria-labelledby="recent-knowledge-heading"
          className="card-surface flex flex-col gap-4 rounded-3xl p-5 sm:p-6 lg:col-span-7"
        >
          <h2 id="recent-knowledge-heading" className="text-base font-semibold text-text-primary">
            Recent activity
          </h2>

          {recentActivity.length === 0 ? (
            <div className="rounded-2xl bg-subtle p-5 text-sm text-text-secondary">
              Your recent journal entries, notes, and book records will appear here so you can
              quickly pick up where you left off.
            </div>
          ) : (
            <ul className="flex flex-col gap-2">
              {recentActivity.map((item) => (
                <li key={item.id}>
                  <Link
                    to={item.to}
                    className="pressable flex items-start justify-between gap-3 rounded-2xl bg-subtle px-4 py-3 hover:bg-accent-soft"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-text-primary">
                        {item.title}
                      </p>
                      {item.preview ? (
                        <p className="mt-0.5 truncate text-xs text-text-secondary">
                          {item.preview}
                        </p>
                      ) : null}
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-0.5 text-[11px]">
                      <span className="font-semibold text-accent-text">{item.kind}</span>
                      <span className="tabular-nums text-text-muted">
                        {item.updatedAt.slice(0, 10)}
                      </span>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section
          aria-labelledby="recent-books-heading"
          className="card-surface flex flex-col gap-4 rounded-3xl p-5 sm:p-6 lg:col-span-5"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 id="recent-books-heading" className="text-base font-semibold text-text-primary">
              Recently updated books
            </h2>
            <Link
              to="/knowledge/books"
              className="text-xs font-semibold text-accent-text hover:underline"
            >
              Library
            </Link>
          </div>

          {recentBooks.length === 0 ? (
            <div className="rounded-2xl bg-subtle p-5 text-sm text-text-secondary">
              No books added yet. Keep track of books you want to read, are reading, or have
              completed in Books Read.
            </div>
          ) : (
            <ul className="flex flex-col gap-2.5">
              {recentBooks.map((book) => (
                <li key={book.id}>
                  <Link
                    to={`/knowledge/books?book=${encodeURIComponent(book.id)}`}
                    className="pressable flex items-center gap-3 rounded-2xl bg-subtle p-3 hover:bg-accent-soft"
                  >
                    {book.coverDataUrl ? (
                      <img
                        src={book.coverDataUrl}
                        alt=""
                        className="h-12 w-9 shrink-0 rounded-md object-cover"
                      />
                    ) : (
                      <div className="flex h-12 w-9 shrink-0 items-center justify-center rounded-md bg-surface text-text-muted">
                        <BookOpen className="h-4 w-4" aria-hidden="true" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-text-primary">
                        {book.title}
                      </p>
                      <p className="truncate text-xs text-text-secondary">
                        {book.author || 'Unknown author'}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${BOOK_STATUS_BADGE_CLASS[book.status]}`}
                    >
                      {BOOK_STATUS_LABELS[book.status]}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}