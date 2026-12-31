import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  Archive,
  ArchiveRestore,
  ArrowRight,
  Layers,
  Pencil,
  Plus,
  Search,
  Tags,
  Trash2,
} from 'lucide-react';
import { ConfirmDialog } from '@/modules/content/components/ConfirmDialog';
import { TaxonomyManagerModal } from '@/modules/content/components/TaxonomyManagerModal';
import { deriveIncomeRecord, todayIsoDate } from '../calculations';
import {
  INCOME_FREQUENCY_LABELS,
  INCOME_SOURCE_TYPE_LABELS,
  SUPPORTED_CURRENCIES,
} from '../constants';
import { formatMoney } from '../currency';
import { incomeRepository } from '../repository';
import { useIncome } from '../useIncome';
import { IncomeNav } from '../components/IncomeNav';
import { IncomeSourceFormModal } from '../components/IncomeSourceFormModal';
import type { CurrencyCode, IncomeSource } from '../types';

type StatusTab = 'active' | 'archived' | 'all';
type SortOption = 'earned_desc' | 'name' | 'recent';

export function IncomeSourcesPage() {
  const { snapshot, activeCurrency, setActiveCurrency, loading, error, refresh } = useIncome();
  const [searchParams, setSearchParams] = useSearchParams();

  const [query, setQuery] = useState('');
  const [statusTab, setStatusTab] = useState<StatusTab>('active');
  const [sortBy, setSortBy] = useState<SortOption>('earned_desc');

  const [formOpen, setFormOpen] = useState(false);
  const [editingSource, setEditingSource] = useState<IncomeSource | null>(null);
  const [pendingDelete, setPendingDelete] = useState<IncomeSource | null>(null);
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      setEditingSource(null);
      setFormOpen(true);
      const next = new URLSearchParams(searchParams);
      next.delete('new');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const categoryById = useMemo(
    () => new Map(snapshot.categories.map((c) => [c.id, c.name])),
    [snapshot.categories],
  );

  const sourceStats = useMemo(() => {
    const today = todayIsoDate();
    const stats = new Map<
      string,
      {
        earnedActiveCurrency: number;
        receivedActiveCurrency: number;
        totalRecords: number;
        otherCurrencyCount: number;
      }
    >();

    for (const r of snapshot.records) {
      if (!r.sourceId) continue;
      const d = deriveIncomeRecord(r, snapshot.payments, today);
      if (d.status === 'cancelled') continue;

      const prev = stats.get(r.sourceId) ?? {
        earnedActiveCurrency: 0,
        receivedActiveCurrency: 0,
        totalRecords: 0,
        otherCurrencyCount: 0,
      };
      prev.totalRecords += 1;
      if (r.currency === activeCurrency) {
        prev.earnedActiveCurrency += r.amountEarned;
        prev.receivedActiveCurrency += d.amountReceived;
      } else {
        prev.otherCurrencyCount += 1;
      }
      stats.set(r.sourceId, prev);
    }

    return stats;
  }, [snapshot.records, snapshot.payments, activeCurrency]);

  const filteredSources = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = snapshot.sources.filter((s) => {
      if (statusTab !== 'all' && s.status !== statusTab) return false;
      if (q) {
        const cat = (s.categoryId && categoryById.get(s.categoryId)) || '';
        const haystack = [s.name, s.description, s.linkedSkillOrProject, s.notes, cat]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      if (sortBy === 'recent') return b.updatedAt.localeCompare(a.updatedAt);
      const ea = sourceStats.get(a.id)?.earnedActiveCurrency ?? 0;
      const eb = sourceStats.get(b.id)?.earnedActiveCurrency ?? 0;
      return eb - ea || a.name.localeCompare(b.name);
    });
  }, [snapshot.sources, statusTab, query, sortBy, categoryById, sourceStats]);

  const comparisonSources = useMemo(
    () =>
      snapshot.sources
        .filter((s) => (sourceStats.get(s.id)?.earnedActiveCurrency ?? 0) > 0)
        .map((s) => ({
          id: s.id,
          name: s.name,
          earned: sourceStats.get(s.id)?.earnedActiveCurrency ?? 0,
          received: sourceStats.get(s.id)?.receivedActiveCurrency ?? 0,
          archived: s.status === 'archived',
        }))
        .sort((a, b) => b.earned - a.earned),
    [snapshot.sources, sourceStats],
  );

  const maxComparisonVal = Math.max(1, ...comparisonSources.map((s) => s.earned));

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    setBusy(true);
    try {
      await incomeRepository.deleteSource(pendingDelete.id);
      setPendingDelete(null);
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
              <Layers className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h1 className="text-balance text-2xl font-semibold tracking-tight text-text-primary sm:text-3xl">
                Income Sources
              </h1>
              <p className="text-pretty max-w-[65ch] text-sm leading-relaxed text-text-secondary sm:text-base">
                Organize jobs, freelance work, content streams, and businesses. Archiving a source
                preserves all historical records.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
            <select
              aria-label="Totals currency"
              value={activeCurrency}
              onChange={(e) => setActiveCurrency(e.target.value as CurrencyCode)}
              className="min-h-11 rounded-xl border border-border-strong bg-subtle px-3 text-base font-semibold text-text-primary sm:text-sm"
            >
              {SUPPORTED_CURRENCIES.map((cur) => (
                <option key={cur.code} value={cur.code}>
                  {cur.symbol} {cur.code}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setCategoriesOpen(true)}
              className="pressable inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl border border-border-strong bg-subtle px-3.5 text-sm font-medium text-text-primary hover:bg-accent-soft"
            >
              <Tags className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              Categories
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingSource(null);
                setFormOpen(true);
              }}
              className="pressable inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink hover:bg-accent-hover"
            >
              <Plus className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
              Add source
            </button>
          </div>
        </div>
      </header>

      <IncomeNav />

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

      {/* Comparison Chart */}
      {comparisonSources.length > 0 ? (
        <section
          aria-labelledby="source-comparison-heading"
          className="card-surface flex flex-col gap-3 rounded-3xl p-5 sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 id="source-comparison-heading" className="text-base font-semibold text-text-primary">
                Source comparison ({activeCurrency})
              </h2>
              <p className="text-xs text-text-secondary">
                All-time non-cancelled earned vs. received totals per source in {activeCurrency}.
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-medium text-text-secondary">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-accent" aria-hidden="true" />
                Earned
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-success-text" aria-hidden="true" />
                Received
              </span>
            </div>
          </div>

          <ul className="flex flex-col gap-2.5">
            {comparisonSources.map((s) => (
              <li key={s.id} className="flex flex-col gap-1">
                <div className="flex items-baseline justify-between gap-2 text-xs">
                  <span className="truncate font-semibold text-text-primary">
                    {s.name}
                    {s.archived ? ' (Archived)' : ''}
                  </span>
                  <span className="tabular-nums shrink-0 text-text-secondary">
                    <span className="text-success-text">{formatMoney(s.received, activeCurrency)}</span>
                    {' / '}
                    <span className="font-semibold text-text-primary">
                      {formatMoney(s.earned, activeCurrency)}
                    </span>
                  </span>
                </div>
                <div className="relative h-2.5 overflow-hidden rounded-full bg-subtle">
                  <div
                    className="absolute inset-y-0 start-0 rounded-full bg-accent/45"
                    style={{ width: `${Math.max(3, (s.earned / maxComparisonVal) * 100)}%` }}
                  />
                  <div
                    className="absolute inset-y-0 start-0 rounded-full bg-success-text"
                    style={{
                      width: `${s.received === 0 ? 0 : Math.max(3, (s.received / maxComparisonVal) * 100)}%`,
                    }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {/* Filter Bar */}
      <div className="card-surface flex flex-col gap-3 rounded-3xl p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search income sources…"
            aria-label="Search income sources"
            className="min-h-10 w-full rounded-xl border border-border-subtle bg-surface ps-10 pe-3.5 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div role="group" aria-label="Source status filter" className="inline-flex rounded-xl bg-subtle p-1">
            {(['active', 'archived', 'all'] as StatusTab[]).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusTab(tab)}
                aria-pressed={statusTab === tab}
                className={`pressable min-h-8 cursor-pointer rounded-lg px-3 text-xs font-semibold capitalize ${
                  statusTab === tab
                    ? 'bg-accent-soft text-accent-text'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          <select
            aria-label="Sort sources"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            className="min-h-10 rounded-xl border border-border-subtle bg-surface px-3 text-base text-text-primary sm:text-xs"
          >
            <option value="earned_desc">Earned: high to low</option>
            <option value="name">Name (A–Z)</option>
            <option value="recent">Recently updated</option>
          </select>
        </div>
      </div>

      {/* Sources Grid */}
      {loading ? (
        <div className="card-surface rounded-3xl p-6 text-sm text-text-secondary">
          Loading income sources…
        </div>
      ) : filteredSources.length === 0 ? (
        <div className="card-surface flex flex-col items-center gap-3 rounded-3xl px-6 py-12 text-center">
          <Layers className="h-8 w-8 text-text-muted" strokeWidth={1.5} aria-hidden="true" />
          <div className="max-w-md">
            <p className="text-base font-semibold text-text-primary">
              {snapshot.sources.length === 0
                ? 'No income sources yet'
                : 'No matching income sources'}
            </p>
            <p className="mt-1 text-sm text-text-secondary">
              {snapshot.sources.length === 0
                ? 'Add your salary, freelance services, consulting, content streams, or side businesses to track earnings per stream.'
                : 'Try changing your search query or switching status tabs.'}
            </p>
          </div>
          {snapshot.sources.length === 0 ? (
            <button
              type="button"
              onClick={() => {
                setEditingSource(null);
                setFormOpen(true);
              }}
              className="pressable inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink hover:bg-accent-hover"
            >
              <Plus className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              Add first source
            </button>
          ) : null}
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredSources.map((s) => {
            const stat = sourceStats.get(s.id) ?? {
              earnedActiveCurrency: 0,
              receivedActiveCurrency: 0,
              totalRecords: 0,
              otherCurrencyCount: 0,
            };
            const cat = (s.categoryId && categoryById.get(s.categoryId)) || 'Uncategorized';
            return (
              <li
                key={s.id}
                className="card-surface flex flex-col justify-between gap-4 rounded-3xl p-5"
              >
                <div className="flex flex-col gap-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="truncate text-base font-semibold text-text-primary">
                        {s.name}
                      </h3>
                      <p className="text-xs text-text-secondary">
                        {INCOME_SOURCE_TYPE_LABELS[s.incomeType]} · {INCOME_FREQUENCY_LABELS[s.frequency]}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                        s.status === 'active'
                          ? 'bg-success-bg text-success-text'
                          : 'bg-subtle text-text-muted'
                      }`}
                    >
                      {s.status === 'active' ? 'Active' : 'Archived'}
                    </span>
                  </div>

                  {s.description ? (
                    <p className="line-clamp-2 text-xs leading-relaxed text-text-secondary">
                      {s.description}
                    </p>
                  ) : null}

                  <div className="flex flex-wrap gap-1.5 text-[11px]">
                    <span className="rounded-lg bg-subtle px-2 py-0.5 font-medium text-text-secondary">
                      {cat}
                    </span>
                    {s.linkedSkillOrProject ? (
                      <span className="rounded-lg bg-accent-soft px-2 py-0.5 font-medium text-accent-text">
                        {s.linkedSkillOrProject}
                      </span>
                    ) : null}
                  </div>

                  <div className="tabular-nums grid grid-cols-2 gap-2 rounded-2xl bg-subtle p-3">
                    <div>
                      <p className="text-[11px] text-text-muted">Earned ({activeCurrency})</p>
                      <p className="mt-0.5 text-sm font-semibold text-text-primary">
                        {formatMoney(stat.earnedActiveCurrency, activeCurrency)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-text-muted">Received ({activeCurrency})</p>
                      <p className="mt-0.5 text-sm font-semibold text-success-text">
                        {formatMoney(stat.receivedActiveCurrency, activeCurrency)}
                      </p>
                    </div>
                  </div>

                  <p className="tabular-nums text-[11px] text-text-muted">
                    {stat.totalRecords} active record{stat.totalRecords === 1 ? '' : 's'}
                    {stat.otherCurrencyCount > 0
                      ? ` (${stat.otherCurrencyCount} in other currencies)`
                      : ''}
                    {s.startDate ? ` · Since ${s.startDate}` : ''}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-border-subtle pt-3">
                  <Link
                    to={`/income/records?source=${encodeURIComponent(s.id)}`}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-accent-text hover:underline"
                  >
                    View records
                    <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                  </Link>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingSource(s);
                        setFormOpen(true);
                      }}
                      aria-label={`Edit ${s.name}`}
                      className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-subtle hover:text-text-primary"
                    >
                      <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void incomeRepository
                          .setSourceArchived(s.id, s.status === 'active')
                          .then(refresh)
                      }
                      aria-label={s.status === 'active' ? `Archive ${s.name}` : `Restore ${s.name}`}
                      className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-subtle hover:text-text-primary"
                    >
                      {s.status === 'active' ? (
                        <Archive className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                      ) : (
                        <ArchiveRestore className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPendingDelete(s)}
                      aria-label={`Delete ${s.name}`}
                      className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-danger-bg hover:text-danger-text"
                    >
                      <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <IncomeSourceFormModal
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditingSource(null);
        }}
        source={editingSource}
        categories={snapshot.categories}
        onCreate={async (input) => {
          await incomeRepository.createSource(input);
          await refresh();
        }}
        onUpdate={async (id, input) => {
          await incomeRepository.updateSource(id, input);
          await refresh();
        }}
      />

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onClose={() => setPendingDelete(null)}
        onConfirm={() => void handleConfirmDelete()}
        title="Delete income source?"
        description={`"${pendingDelete?.name ?? ''}" will be removed. Its historical income records will remain saved as "Unassigned".`}
        confirmLabel="Delete source"
        busy={busy}
      />

      <TaxonomyManagerModal
        open={categoriesOpen}
        onClose={() => setCategoriesOpen(false)}
        title="Manage income categories"
        description="Customize the categories used across your income records and sources."
        singularLabel="Category"
        items={snapshot.categories.map((c) => ({ id: c.id, name: c.name }))}
        onCreate={async (name) => {
          await incomeRepository.createCategory(name);
          await refresh();
        }}
        onRename={async (id, name) => {
          await incomeRepository.renameCategory(id, name);
          await refresh();
        }}
        onDelete={async (id) => {
          await incomeRepository.deleteCategory(id);
          await refresh();
        }}
      />
    </div>
  );
}