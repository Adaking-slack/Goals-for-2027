import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  Download,
  Plus,
  ReceiptText,
  Search,
  Tags,
} from 'lucide-react';
import { TaxonomyManagerModal } from '@/modules/content/components/TaxonomyManagerModal';
import { deriveIncomeRecord, todayIsoDate, type DerivedIncomeRecord } from '../calculations';
import { PAYMENT_STATUS_LABELS, SUPPORTED_CURRENCIES } from '../constants';
import { formatMoney } from '../currency';
import { exportIncomeRecordsCsv } from '../exportCsv';
import { incomeRepository, type IncomeCrossLinks } from '../repository';
import { useIncome } from '../useIncome';
import { IncomeNav } from '../components/IncomeNav';
import { IncomeRecordDetailModal } from '../components/IncomeRecordDetailModal';
import { IncomeRecordFormModal } from '../components/IncomeRecordFormModal';
import { RecordPaymentModal } from '../components/RecordPaymentModal';
import { STATUS_BADGE_CLASS } from '../components/statusStyles';
import type { CurrencyCode, IncomePayment, PaymentStatus } from '../types';

type SortOption = 'date_desc' | 'date_asc' | 'amount_desc' | 'amount_asc' | 'source' | 'status';
type ArchiveFilter = 'active' | 'archived' | 'all';

const STATUS_SORT_ORDER: Record<PaymentStatus, number> = {
  overdue: 0,
  partial: 1,
  expected: 2,
  received: 3,
  cancelled: 4,
};

export function IncomeRecordsPage() {
  const { snapshot, activeCurrency, setActiveCurrency, loading, error, refresh } = useIncome();
  const [searchParams, setSearchParams] = useSearchParams();

  const [crossLinks, setCrossLinks] = useState<IncomeCrossLinks>({ contentItems: [], goals: [] });

  // Filters
  const [query, setQuery] = useState('');
  const [currencyFilter, setCurrencyFilter] = useState<'all' | CurrencyCode>('all');
  const [categoryFilter, setCategoryFilter] = useState(() => searchParams.get('category') ?? '');
  const [sourceFilter, setSourceFilter] = useState(() => searchParams.get('source') ?? '');
  const [statusFilter, setStatusFilter] = useState<'' | 'outstanding' | PaymentStatus>(
    () => (searchParams.get('status') as '' | 'outstanding' | PaymentStatus) ?? '',
  );
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [archiveFilter, setArchiveFilter] = useState<ArchiveFilter>('active');
  const [sortBy, setSortBy] = useState<SortOption>('date_desc');

  // Modals
  const [formOpen, setFormOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<DerivedIncomeRecord | null>(null);
  const [detailRecordId, setDetailRecordId] = useState<string | null>(
    () => searchParams.get('item'),
  );
  const [paymentTarget, setPaymentTarget] = useState<{
    derived: DerivedIncomeRecord;
    editingPayment: IncomePayment | null;
  } | null>(null);
  const [categoriesOpen, setCategoriesOpen] = useState(false);

  useEffect(() => {
    void incomeRepository
      .loadCrossLinks()
      .then(setCrossLinks)
      .catch(() => {
        // Non-fatal: cross-links remain empty if unavailable
      });
  }, []);

  // Honor URL params for quick navigation (?new=1, ?source=, ?category=, ?item=)
  useEffect(() => {
    if (searchParams.get('new') === '1') {
      setEditingRecord(null);
      setFormOpen(true);
      const next = new URLSearchParams(searchParams);
      next.delete('new');
      setSearchParams(next, { replace: true });
    }
    const paramSource = searchParams.get('source');
    if (paramSource !== null) setSourceFilter(paramSource);
    const paramCategory = searchParams.get('category');
    if (paramCategory !== null) setCategoryFilter(paramCategory);
    const paramItem = searchParams.get('item');
    if (paramItem) setDetailRecordId(paramItem);
  }, [searchParams, setSearchParams]);

  const sourceById = useMemo(
    () => new Map(snapshot.sources.map((s) => [s.id, s.name])),
    [snapshot.sources],
  );
  const categoryById = useMemo(
    () => new Map(snapshot.categories.map((c) => [c.id, c.name])),
    [snapshot.categories],
  );
  const contentById = useMemo(
    () => new Map(crossLinks.contentItems.map((c) => [c.id, c.title])),
    [crossLinks.contentItems],
  );
  const goalById = useMemo(
    () => new Map(crossLinks.goals.map((g) => [g.id, g.title])),
    [crossLinks.goals],
  );

  const derivedAll = useMemo(() => {
    const today = todayIsoDate();
    return snapshot.records.map((r) => deriveIncomeRecord(r, snapshot.payments, today));
  }, [snapshot.records, snapshot.payments]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = derivedAll.filter((d) => {
      const r = d.record;
      if (archiveFilter === 'active' && r.archivedAt) return false;
      if (archiveFilter === 'archived' && !r.archivedAt) return false;
      if (currencyFilter !== 'all' && r.currency !== currencyFilter) return false;
      if (categoryFilter === '__none__' && r.categoryId !== null) return false;
      if (categoryFilter && categoryFilter !== '__none__' && r.categoryId !== categoryFilter) {
        return false;
      }
      if (sourceFilter === '__none__' && r.sourceId !== null) return false;
      if (sourceFilter && sourceFilter !== '__none__' && r.sourceId !== sourceFilter) {
        return false;
      }
      if (statusFilter === 'outstanding') {
        if (d.status !== 'expected' && d.status !== 'partial' && d.status !== 'overdue') {
          return false;
        }
      } else if (statusFilter && d.status !== statusFilter) {
        return false;
      }
      if (dateFrom && r.dateEarned < dateFrom) return false;
      if (dateTo && r.dateEarned > dateTo) return false;
      if (q) {
        const sourceLabel = (r.sourceId && sourceById.get(r.sourceId)) || '';
        const catLabel = (r.categoryId && categoryById.get(r.categoryId)) || '';
        const haystack = [r.title, r.payer, r.reference, r.notes, sourceLabel, catLabel]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      switch (sortBy) {
        case 'date_asc':
          return a.record.dateEarned.localeCompare(b.record.dateEarned);
        case 'amount_desc':
          return b.record.amountEarned - a.record.amountEarned;
        case 'amount_asc':
          return a.record.amountEarned - b.record.amountEarned;
        case 'source': {
          const sa = (a.record.sourceId && sourceById.get(a.record.sourceId)) || 'zzz';
          const sb = (b.record.sourceId && sourceById.get(b.record.sourceId)) || 'zzz';
          return sa.localeCompare(sb) || b.record.dateEarned.localeCompare(a.record.dateEarned);
        }
        case 'status':
          return (
            STATUS_SORT_ORDER[a.status] - STATUS_SORT_ORDER[b.status] ||
            b.record.dateEarned.localeCompare(a.record.dateEarned)
          );
        case 'date_desc':
        default:
          return (
            b.record.dateEarned.localeCompare(a.record.dateEarned) ||
            b.record.updatedAt.localeCompare(a.record.updatedAt)
          );
      }
    });
  }, [
    derivedAll,
    query,
    currencyFilter,
    categoryFilter,
    sourceFilter,
    statusFilter,
    dateFrom,
    dateTo,
    archiveFilter,
    sortBy,
    sourceById,
    categoryById,
  ]);

  // Strictly per-currency totals for the filtered view (never mixes NGN + USD)
  const totalsByCurrency = useMemo(() => {
    const map = new Map<
      CurrencyCode,
      { currency: CurrencyCode; earned: number; received: number; outstanding: number; count: number }
    >();
    for (const d of filtered) {
      if (d.status === 'cancelled') continue;
      const prev = map.get(d.record.currency) ?? {
        currency: d.record.currency,
        earned: 0,
        received: 0,
        outstanding: 0,
        count: 0,
      };
      prev.earned += d.record.amountEarned;
      prev.received += d.amountReceived;
      prev.outstanding += d.outstandingBalance;
      prev.count += 1;
      map.set(d.record.currency, prev);
    }
    return Array.from(map.values());
  }, [filtered]);

  const activeDetail = useMemo(
    () => (detailRecordId ? derivedAll.find((d) => d.record.id === detailRecordId) ?? null : null),
    [detailRecordId, derivedAll],
  );

  const hasFilters = Boolean(
    query ||
      currencyFilter !== 'all' ||
      categoryFilter ||
      sourceFilter ||
      statusFilter ||
      dateFrom ||
      dateTo ||
      archiveFilter !== 'active',
  );

  const resetFilters = () => {
    setQuery('');
    setCurrencyFilter('all');
    setCategoryFilter('');
    setSourceFilter('');
    setStatusFilter('');
    setDateFrom('');
    setDateTo('');
    setArchiveFilter('active');
    setSearchParams({}, { replace: true });
  };

  const handleCloseDetail = () => {
    setDetailRecordId(null);
    if (searchParams.has('item')) {
      const next = new URLSearchParams(searchParams);
      next.delete('item');
      setSearchParams(next, { replace: true });
    }
  };

  const handleExportCsv = () => {
    exportIncomeRecordsCsv(
      filtered,
      { sourceById, categoryById, contentById, goalById },
      'lifeos-income-records',
    );
  };

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
      {/* Header */}
      <header className="card-surface flex flex-col gap-4 rounded-3xl p-5 sm:p-7">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex min-w-0 items-start gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-accent-soft text-accent-text shadow-[inset_0_1px_0_rgba(255,255,255,0.78)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]">
              <ReceiptText className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h1 className="text-balance text-2xl font-semibold tracking-tight text-text-primary sm:text-3xl">
                Income Records
              </h1>
              <p className="text-pretty max-w-[65ch] text-sm leading-relaxed text-text-secondary sm:text-base">
                Log every salary, project, freelance fee, or sale, and track earned vs. received
                amounts across currencies.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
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
              onClick={handleExportCsv}
              disabled={filtered.length === 0}
              className="pressable inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl border border-border-strong bg-subtle px-3.5 text-sm font-medium text-text-primary hover:bg-accent-soft disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Download className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingRecord(null);
                setFormOpen(true);
              }}
              className="pressable inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink hover:bg-accent-hover"
            >
              <Plus className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
              Record income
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

      {/* Filter Toolbar */}
      <section aria-label="Filter income records" className="card-surface flex flex-col gap-3 rounded-3xl p-4 sm:p-5">
        <div className="flex flex-col gap-2.5 lg:flex-row">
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
              placeholder="Search title, client, source, reference, or notes…"
              aria-label="Search income records"
              className="min-h-10 w-full rounded-xl border border-border-subtle bg-surface ps-10 pe-3.5 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <select
              aria-label="Filter by currency"
              value={currencyFilter}
              onChange={(e) => {
                const val = e.target.value as 'all' | CurrencyCode;
                setCurrencyFilter(val);
                if (val !== 'all') setActiveCurrency(val);
              }}
              className="min-h-10 rounded-xl border border-border-subtle bg-surface px-3 text-base text-text-primary sm:text-xs"
            >
              <option value="all">All currencies</option>
              {SUPPORTED_CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.symbol} {c.code}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by source"
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
              className="min-h-10 max-w-44 rounded-xl border border-border-subtle bg-surface px-3 text-base text-text-primary sm:text-xs"
            >
              <option value="">All sources</option>
              <option value="__none__">Unassigned</option>
              {snapshot.sources.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                  {s.status === 'archived' ? ' (Archived)' : ''}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="min-h-10 max-w-44 rounded-xl border border-border-subtle bg-surface px-3 text-base text-text-primary sm:text-xs"
            >
              <option value="">All categories</option>
              <option value="__none__">Uncategorized</option>
              {snapshot.categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as '' | 'outstanding' | PaymentStatus)}
              className="min-h-10 rounded-xl border border-border-subtle bg-surface px-3 text-base text-text-primary sm:text-xs"
            >
              <option value="">All statuses</option>
              <option value="outstanding">Outstanding (unpaid/partial/overdue)</option>
              {(Object.entries(PAYMENT_STATUS_LABELS) as [PaymentStatus, string][]).map(
                ([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ),
              )}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-border-subtle pt-3">
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 text-xs text-text-secondary">
              <span>From</span>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="min-h-9 rounded-xl border border-border-subtle bg-surface px-2.5 text-base text-text-primary sm:text-xs"
              />
            </label>
            <label className="inline-flex items-center gap-1.5 text-xs text-text-secondary">
              <span>To</span>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="min-h-9 rounded-xl border border-border-subtle bg-surface px-2.5 text-base text-text-primary sm:text-xs"
              />
            </label>

            <select
              aria-label="Archive visibility"
              value={archiveFilter}
              onChange={(e) => setArchiveFilter(e.target.value as ArchiveFilter)}
              className="min-h-9 rounded-xl border border-border-subtle bg-surface px-2.5 text-base text-text-primary sm:text-xs"
            >
              <option value="active">Active only</option>
              <option value="archived">Archived only</option>
              <option value="all">Active & archived</option>
            </select>

            <select
              aria-label="Sort records"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="min-h-9 rounded-xl border border-border-subtle bg-surface px-2.5 text-base text-text-primary sm:text-xs"
            >
              <option value="date_desc">Date: newest first</option>
              <option value="date_asc">Date: oldest first</option>
              <option value="amount_desc">Amount: high to low</option>
              <option value="amount_asc">Amount: low to high</option>
              <option value="source">Source (A–Z)</option>
              <option value="status">Payment status</option>
            </select>
          </div>

          {hasFilters ? (
            <button
              type="button"
              onClick={resetFilters}
              className="cursor-pointer text-xs font-semibold text-accent-text hover:underline"
            >
              Clear filters
            </button>
          ) : null}
        </div>
      </section>

      {/* Per-currency filtered totals (never combines currencies) */}
      {totalsByCurrency.length > 0 ? (
        <section aria-label="Filtered totals by currency" className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {totalsByCurrency.map((row) => (
            <div key={row.currency} className="card-surface flex flex-col gap-1 rounded-2xl p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-text-secondary">
                  {row.currency} summary ({row.count} active)
                </span>
                <span className="tabular-nums text-[11px] text-text-muted">No cross-currency mix</span>
              </div>
              <div className="tabular-nums flex flex-wrap gap-x-4 gap-y-1 text-xs">
                <span className="text-text-primary">
                  Earned: <strong>{formatMoney(row.earned, row.currency)}</strong>
                </span>
                <span className="text-success-text">
                  Received: <strong>{formatMoney(row.received, row.currency)}</strong>
                </span>
                <span className="text-warning-text">
                  Owed: <strong>{formatMoney(row.outstanding, row.currency)}</strong>
                </span>
              </div>
            </div>
          ))}
        </section>
      ) : null}

      {/* Records List: Desktop Table + Mobile Cards */}
      <section aria-label="Income records list" className="card-surface overflow-hidden rounded-3xl">
        {loading ? (
          <div className="p-6 text-sm text-text-secondary">Loading income records…</div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
            <ReceiptText className="h-8 w-8 text-text-muted" strokeWidth={1.5} aria-hidden="true" />
            <div className="max-w-md">
              <p className="text-base font-semibold text-text-primary">
                {snapshot.records.length === 0
                  ? 'No income records yet'
                  : 'No records match your filters'}
              </p>
              <p className="mt-1 text-sm text-text-secondary">
                {snapshot.records.length === 0
                  ? 'Add your first salary, freelance invoice, or side-income entry to start tracking earned and received amounts.'
                  : 'Try adjusting your search query, status, or date range.'}
              </p>
            </div>
            {snapshot.records.length === 0 ? (
              <button
                type="button"
                onClick={() => {
                  setEditingRecord(null);
                  setFormOpen(true);
                }}
                className="pressable inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink hover:bg-accent-hover"
              >
                <Plus className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                Record first income
              </button>
            ) : (
              <button
                type="button"
                onClick={resetFilters}
                className="pressable min-h-10 cursor-pointer rounded-xl border border-border-strong bg-subtle px-4 text-sm font-medium text-text-primary hover:bg-accent-soft"
              >
                Clear filters
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full border-collapse text-start text-sm">
                <thead>
                  <tr className="border-b border-border-subtle bg-subtle/60 text-xs font-semibold text-text-secondary">
                    <th className="px-5 py-3 text-start">Title</th>
                    <th className="px-4 py-3 text-start">Source / Category</th>
                    <th className="px-4 py-3 text-start">Date</th>
                    <th className="px-4 py-3 text-end">Earned</th>
                    <th className="px-4 py-3 text-end">Received</th>
                    <th className="px-4 py-3 text-end">Outstanding</th>
                    <th className="px-5 py-3 text-end">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {filtered.map((d) => {
                    const r = d.record;
                    const src = (r.sourceId && sourceById.get(r.sourceId)) || 'Unassigned';
                    const cat = (r.categoryId && categoryById.get(r.categoryId)) || 'Uncategorized';
                    return (
                      <tr
                        key={r.id}
                        onClick={() => setDetailRecordId(r.id)}
                        className="cursor-pointer transition-colors hover:bg-accent-soft/50"
                      >
                        <td className="px-5 py-3.5">
                          <p className="font-semibold text-text-primary">{r.title}</p>
                          <p className="text-xs text-text-muted">
                            {r.payer || r.reference || r.currency}
                            {r.archivedAt ? ' · Archived' : ''}
                          </p>
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="text-text-primary">{src}</p>
                          <p className="text-xs text-text-muted">{cat}</p>
                        </td>
                        <td className="tabular-nums whitespace-nowrap px-4 py-3.5 text-text-secondary">
                          <p>{r.dateEarned}</p>
                          {r.expectedPaymentDate && d.outstandingBalance > 0 ? (
                            <p className="text-[11px] text-text-muted">Due {r.expectedPaymentDate}</p>
                          ) : null}
                        </td>
                        <td className="tabular-nums whitespace-nowrap px-4 py-3.5 text-end font-semibold text-text-primary">
                          {formatMoney(r.amountEarned, r.currency)}
                        </td>
                        <td className="tabular-nums whitespace-nowrap px-4 py-3.5 text-end font-medium text-success-text">
                          {formatMoney(d.amountReceived, r.currency)}
                        </td>
                        <td className="tabular-nums whitespace-nowrap px-4 py-3.5 text-end font-medium text-warning-text">
                          {d.outstandingBalance > 0
                            ? formatMoney(d.outstandingBalance, r.currency)
                            : '—'}
                        </td>
                        <td className="whitespace-nowrap px-5 py-3.5 text-end">
                          <span
                            className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${STATUS_BADGE_CLASS[d.status]}`}
                          >
                            {PAYMENT_STATUS_LABELS[d.status]}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Card List */}
            <ul className="flex flex-col divide-y divide-border-subtle md:hidden">
              {filtered.map((d) => {
                const r = d.record;
                const src = (r.sourceId && sourceById.get(r.sourceId)) || 'Unassigned';
                return (
                  <li key={r.id}>
                    <button
                      type="button"
                      onClick={() => setDetailRecordId(r.id)}
                      className="pressable flex w-full cursor-pointer flex-col gap-2 px-4 py-3.5 text-start hover:bg-accent-soft/40"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-text-primary">
                            {r.title}
                          </p>
                          <p className="tabular-nums text-xs text-text-secondary">
                            {src} · {r.dateEarned}
                            {r.archivedAt ? ' · Archived' : ''}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${STATUS_BADGE_CLASS[d.status]}`}
                        >
                          {PAYMENT_STATUS_LABELS[d.status]}
                        </span>
                      </div>
                      <div className="tabular-nums flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-text-primary">
                          Earned: {formatMoney(r.amountEarned, r.currency)}
                        </span>
                        <span className="text-success-text">
                          Paid: {formatMoney(d.amountReceived, r.currency)}
                        </span>
                        {d.outstandingBalance > 0 ? (
                          <span className="text-warning-text">
                            Owed: {formatMoney(d.outstandingBalance, r.currency)}
                          </span>
                        ) : null}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </section>

      {/* Modals */}
      <IncomeRecordFormModal
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditingRecord(null);
        }}
        record={editingRecord?.record ?? null}
        sources={snapshot.sources}
        categories={snapshot.categories}
        crossLinks={crossLinks}
        defaultCurrency={activeCurrency}
        defaultSourceId={sourceFilter && sourceFilter !== '__none__' ? sourceFilter : null}
        onCreate={async (input) => {
          await incomeRepository.createRecord(input);
          await refresh();
        }}
        onUpdate={async (id, input) => {
          await incomeRepository.updateRecord(id, input);
          await refresh();
        }}
      />

      <IncomeRecordDetailModal
        open={Boolean(activeDetail)}
        onClose={handleCloseDetail}
        derived={activeDetail}
        sourceName={
          (activeDetail?.record.sourceId && sourceById.get(activeDetail.record.sourceId)) ||
          'Unassigned'
        }
        categoryName={
          (activeDetail?.record.categoryId && categoryById.get(activeDetail.record.categoryId)) ||
          'Uncategorized'
        }
        crossLinks={crossLinks}
        onEdit={(d) => {
          setEditingRecord(d);
          setFormOpen(true);
        }}
        onDuplicate={async (id) => {
          const copy = await incomeRepository.duplicateRecord(id);
          await refresh();
          if (copy) setDetailRecordId(copy.id);
        }}
        onToggleCancel={async (id, cancelled) => {
          await incomeRepository.setRecordCancelled(id, cancelled);
          await refresh();
        }}
        onToggleArchive={async (id, archived) => {
          await incomeRepository.setRecordArchived(id, archived);
          await refresh();
        }}
        onDelete={async (id) => {
          await incomeRepository.deleteRecord(id);
          await refresh();
        }}
        onAddPayment={(d) => setPaymentTarget({ derived: d, editingPayment: null })}
        onEditPayment={(d, p) => setPaymentTarget({ derived: d, editingPayment: p })}
        onDeletePayment={async (paymentId) => {
          await incomeRepository.deletePayment(paymentId);
          await refresh();
        }}
      />

      <RecordPaymentModal
        open={Boolean(paymentTarget)}
        onClose={() => setPaymentTarget(null)}
        derived={paymentTarget?.derived ?? null}
        editingPayment={paymentTarget?.editingPayment ?? null}
        onAddPayment={async (input) => {
          await incomeRepository.addPayment(input);
          await refresh();
        }}
        onUpdatePayment={async (id, updates) => {
          await incomeRepository.updatePayment(id, updates);
          await refresh();
        }}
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