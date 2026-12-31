import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  Clock,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { ConfirmDialog } from '@/modules/content/components/ConfirmDialog';
import { deriveIncomeRecord, todayIsoDate, type DerivedIncomeRecord } from '../calculations';
import { PAYMENT_STATUS_LABELS, SUPPORTED_CURRENCIES } from '../constants';
import { formatMoney } from '../currency';
import { incomeRepository, type IncomeCrossLinks } from '../repository';
import { useIncome } from '../useIncome';
import { IncomeNav } from '../components/IncomeNav';
import { IncomeRecordDetailModal } from '../components/IncomeRecordDetailModal';
import { IncomeRecordFormModal } from '../components/IncomeRecordFormModal';
import { RecordPaymentModal } from '../components/RecordPaymentModal';
import { STATUS_BADGE_CLASS } from '../components/statusStyles';
import type { CurrencyCode, IncomePayment, PaymentStatus } from '../types';

function addDaysIso(baseIso: string, days: number): string {
  const [y, m, d] = baseIso.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, (d || 1) + days);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
    dt.getDate(),
  ).padStart(2, '0')}`;
}

export function PaymentTrackerPage() {
  const { snapshot, activeCurrency, setActiveCurrency, loading, error, refresh } = useIncome();
  const [searchParams, setSearchParams] = useSearchParams();

  const [crossLinks, setCrossLinks] = useState<IncomeCrossLinks>({ contentItems: [], goals: [] });

  // Filters
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'outstanding' | 'all' | PaymentStatus>(() => {
    const param = searchParams.get('status');
    if (
      param === 'outstanding' ||
      param === 'all' ||
      param === 'expected' ||
      param === 'partial' ||
      param === 'overdue' ||
      param === 'received' ||
      param === 'cancelled'
    ) {
      return param;
    }
    return 'outstanding';
  });
  const [sourceFilter, setSourceFilter] = useState('');
  const [payerFilter, setPayerFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  // Modals
  const [newExpectedOpen, setNewExpectedOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<DerivedIncomeRecord | null>(null);
  const [detailRecordId, setDetailRecordId] = useState<string | null>(
    () => searchParams.get('item'),
  );
  const [paymentTarget, setPaymentTarget] = useState<{
    derived: DerivedIncomeRecord;
    editingPayment: IncomePayment | null;
  } | null>(null);
  const [pendingDeletePayment, setPendingDeletePayment] = useState<IncomePayment | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void incomeRepository
      .loadCrossLinks()
      .then(setCrossLinks)
      .catch(() => {
        // Non-fatal
      });
  }, []);

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      setEditingRecord(null);
      setNewExpectedOpen(true);
      const next = new URLSearchParams(searchParams);
      next.delete('new');
      setSearchParams(next, { replace: true });
    }
    const item = searchParams.get('item');
    if (item) setDetailRecordId(item);
    const paramStatus = searchParams.get('status');
    if (
      paramStatus === 'outstanding' ||
      paramStatus === 'all' ||
      paramStatus === 'expected' ||
      paramStatus === 'partial' ||
      paramStatus === 'overdue' ||
      paramStatus === 'received' ||
      paramStatus === 'cancelled'
    ) {
      setStatusFilter(paramStatus);
    }
  }, [searchParams, setSearchParams]);

  const sourceById = useMemo(
    () => new Map(snapshot.sources.map((s) => [s.id, s.name])),
    [snapshot.sources],
  );
  const categoryById = useMemo(
    () => new Map(snapshot.categories.map((c) => [c.id, c.name])),
    [snapshot.categories],
  );

  const today = todayIsoDate();
  const in7Days = addDaysIso(today, 7);
  const last30Days = addDaysIso(today, -30);

  const derivedAll = useMemo(
    () => snapshot.records.map((r) => deriveIncomeRecord(r, snapshot.payments, today)),
    [snapshot.records, snapshot.payments, today],
  );

  const derivedById = useMemo(
    () => new Map(derivedAll.map((d) => [d.record.id, d])),
    [derivedAll],
  );

  const payers = useMemo(() => {
    const set = new Set<string>();
    for (const r of snapshot.records) {
      if (r.payer.trim()) set.add(r.payer.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [snapshot.records]);

  // Overview stats strictly in activeCurrency
  const overview = useMemo(() => {
    const activeRows = derivedAll.filter(
      (d) => d.status !== 'cancelled' && d.record.currency === activeCurrency,
    );
    const totalOutstanding = activeRows.reduce((s, d) => s + d.outstandingBalance, 0);
    const expectedSoon = activeRows
      .filter(
        (d) =>
          d.outstandingBalance > 0 &&
          d.record.expectedPaymentDate &&
          d.record.expectedPaymentDate >= today &&
          d.record.expectedPaymentDate <= in7Days,
      )
      .reduce((s, d) => s + d.outstandingBalance, 0);
    const partiallyReceived = activeRows
      .filter((d) => d.status === 'partial')
      .reduce((s, d) => s + d.outstandingBalance, 0);
    const overdue = activeRows
      .filter((d) => d.status === 'overdue')
      .reduce((s, d) => s + d.outstandingBalance, 0);

    const validIds = new Set(activeRows.map((d) => d.record.id));
    const recentlyReceived = snapshot.payments
      .filter(
        (p) =>
          p.currency === activeCurrency &&
          validIds.has(p.incomeRecordId) &&
          p.dateReceived >= last30Days,
      )
      .reduce((s, p) => s + p.amount, 0);

    return { totalOutstanding, expectedSoon, partiallyReceived, overdue, recentlyReceived };
  }, [derivedAll, snapshot.payments, activeCurrency, today, in7Days, last30Days]);

  const filteredRecords = useMemo(() => {
    const q = query.trim().toLowerCase();
    return derivedAll
      .filter((d) => {
        const r = d.record;
        if (r.currency !== activeCurrency) return false;
        if (statusFilter === 'outstanding') {
          if (d.status !== 'expected' && d.status !== 'partial' && d.status !== 'overdue') {
            return false;
          }
        } else if (statusFilter !== 'all' && d.status !== statusFilter) {
          return false;
        }
        if (sourceFilter && r.sourceId !== sourceFilter) return false;
        if (payerFilter && r.payer.trim() !== payerFilter) return false;
        const refDate = r.expectedPaymentDate ?? r.dateEarned;
        if (dateFrom && refDate < dateFrom) return false;
        if (dateTo && refDate > dateTo) return false;
        if (q) {
          const src = (r.sourceId && sourceById.get(r.sourceId)) || '';
          const haystack = [r.title, r.payer, r.notes, r.reference, src].join(' ').toLowerCase();
          if (!haystack.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        // Overdue first, then earliest expected payment date
        if (a.status === 'overdue' && b.status !== 'overdue') return -1;
        if (b.status === 'overdue' && a.status !== 'overdue') return 1;
        return (a.record.expectedPaymentDate ?? a.record.dateEarned).localeCompare(
          b.record.expectedPaymentDate ?? b.record.dateEarned,
        );
      });
  }, [derivedAll, activeCurrency, statusFilter, sourceFilter, payerFilter, dateFrom, dateTo, query, sourceById]);

  const recentPaymentsHistory = useMemo(() => {
    const q = query.trim().toLowerCase();
    return snapshot.payments
      .filter((p) => {
        if (p.currency !== activeCurrency) return false;
        const parent = derivedById.get(p.incomeRecordId);
        if (!parent) return false;
        if (sourceFilter && parent.record.sourceId !== sourceFilter) return false;
        if (payerFilter && parent.record.payer.trim() !== payerFilter) return false;
        if (q) {
          const haystack = [parent.record.title, parent.record.payer, p.notes, p.paymentMethod]
            .join(' ')
            .toLowerCase();
          if (!haystack.includes(q)) return false;
        }
        return true;
      })
      .sort(
        (a, b) =>
          b.dateReceived.localeCompare(a.dateReceived) || b.createdAt.localeCompare(a.createdAt),
      )
      .slice(0, 30);
  }, [snapshot.payments, activeCurrency, derivedById, sourceFilter, payerFilter, query]);

  const activeDetail = useMemo(
    () => (detailRecordId ? derivedById.get(detailRecordId) ?? null : null),
    [detailRecordId, derivedById],
  );

  const handleCloseDetail = () => {
    setDetailRecordId(null);
    if (searchParams.has('item')) {
      const next = new URLSearchParams(searchParams);
      next.delete('item');
      setSearchParams(next, { replace: true });
    }
  };

  const handleConfirmDeletePayment = async () => {
    if (!pendingDeletePayment) return;
    setBusy(true);
    try {
      await incomeRepository.deletePayment(pendingDeletePayment.id);
      setPendingDeletePayment(null);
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
              <Clock className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h1 className="text-balance text-2xl font-semibold tracking-tight text-text-primary sm:text-3xl">
                Payment Tracker
              </h1>
              <p className="text-pretty max-w-[65ch] text-sm leading-relaxed text-text-secondary sm:text-base">
                Monitor expected payments, log partial installments without overwriting history, and
                stay on top of overdue balances.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
            <select
              aria-label="Active currency"
              value={activeCurrency}
              onChange={(e) => setActiveCurrency(e.target.value as CurrencyCode)}
              className="min-h-11 rounded-xl border border-border-strong bg-subtle px-3 text-base font-semibold text-text-primary sm:text-sm"
            >
              {SUPPORTED_CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.symbol} {c.code}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => {
                setEditingRecord(null);
                setNewExpectedOpen(true);
              }}
              className="pressable inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink hover:bg-accent-hover"
            >
              <Plus className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
              Add expected payment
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

      {/* Overview Cards */}
      <section aria-label="Payment overview">
        <ul className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          <li className="card-surface rounded-2xl p-4">
            <p className="text-xs font-medium text-text-secondary">Total outstanding</p>
            <p className="tabular-nums mt-1 text-lg font-semibold text-warning-text">
              {loading ? '—' : formatMoney(overview.totalOutstanding, activeCurrency)}
            </p>
          </li>
          <li className="card-surface rounded-2xl p-4">
            <p className="text-xs font-medium text-text-secondary">Expected (next 7 days)</p>
            <p className="tabular-nums mt-1 text-lg font-semibold text-text-primary">
              {loading ? '—' : formatMoney(overview.expectedSoon, activeCurrency)}
            </p>
          </li>
          <li className="card-surface rounded-2xl p-4">
            <p className="text-xs font-medium text-text-secondary">Partially received</p>
            <p className="tabular-nums mt-1 text-lg font-semibold text-accent-text">
              {loading ? '—' : formatMoney(overview.partiallyReceived, activeCurrency)}
            </p>
          </li>
          <li
            className={`card-surface rounded-2xl p-4 ${
              overview.overdue > 0 ? 'ring-1 ring-danger-text/30' : ''
            }`}
          >
            <p className="text-xs font-medium text-text-secondary">Overdue</p>
            <p className="tabular-nums mt-1 text-lg font-semibold text-danger-text">
              {loading ? '—' : formatMoney(overview.overdue, activeCurrency)}
            </p>
          </li>
          <li className="card-surface col-span-2 rounded-2xl p-4 lg:col-span-1">
            <p className="text-xs font-medium text-text-secondary">Received (30 days)</p>
            <p className="tabular-nums mt-1 text-lg font-semibold text-success-text">
              {loading ? '—' : formatMoney(overview.recentlyReceived, activeCurrency)}
            </p>
          </li>
        </ul>
      </section>

      {/* Filters */}
      <section aria-label="Filter payments" className="card-surface flex flex-col gap-3 rounded-3xl p-4 sm:p-5">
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
              placeholder="Search description, client, source, or note…"
              aria-label="Search payments"
              className="min-h-10 w-full rounded-xl border border-border-subtle bg-surface ps-10 pe-3.5 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <select
              aria-label="Filter by payment status"
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as 'outstanding' | 'all' | PaymentStatus)
              }
              className="min-h-10 rounded-xl border border-border-subtle bg-surface px-3 text-base text-text-primary sm:text-xs"
            >
              <option value="outstanding">Outstanding only</option>
              <option value="all">All statuses</option>
              {(Object.entries(PAYMENT_STATUS_LABELS) as [PaymentStatus, string][]).map(
                ([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ),
              )}
            </select>

            <select
              aria-label="Filter by source"
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
              className="min-h-10 max-w-44 rounded-xl border border-border-subtle bg-surface px-3 text-base text-text-primary sm:text-xs"
            >
              <option value="">All sources</option>
              {snapshot.sources.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>

            {payers.length > 0 ? (
              <select
                aria-label="Filter by client or payer"
                value={payerFilter}
                onChange={(e) => setPayerFilter(e.target.value)}
                className="min-h-10 max-w-44 rounded-xl border border-border-subtle bg-surface px-3 text-base text-text-primary sm:text-xs"
              >
                <option value="">All clients / payers</option>
                {payers.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            ) : null}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-border-subtle pt-3">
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
        </div>
      </section>

      {/* Tracked Records List */}
      <section aria-labelledby="tracked-payments-heading" className="card-surface overflow-hidden rounded-3xl">
        <div className="border-b border-border-subtle px-5 py-4 sm:px-6">
          <h2 id="tracked-payments-heading" className="text-base font-semibold text-text-primary">
            Tracked payments ({activeCurrency})
          </h2>
          <p className="text-xs text-text-secondary">
            Overdue balances are highlighted first based on expected payment date.
          </p>
        </div>

        {loading ? (
          <div className="p-6 text-sm text-text-secondary">Loading payments…</div>
        ) : filteredRecords.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-text-secondary">
            {statusFilter === 'outstanding'
              ? `No outstanding payments owed in ${activeCurrency}.`
              : `No payment entries match your filters in ${activeCurrency}.`}
          </div>
        ) : (
          <ul className="flex flex-col divide-y divide-border-subtle">
            {filteredRecords.map((d) => {
              const r = d.record;
              const pct =
                r.amountEarned > 0
                  ? Math.min(100, Math.round((d.amountReceived / r.amountEarned) * 100))
                  : 0;
              return (
                <li
                  key={r.id}
                  className={`flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between ${
                    d.status === 'overdue' ? 'bg-danger-bg/35' : ''
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setDetailRecordId(r.id)}
                    className="flex min-w-0 flex-1 cursor-pointer flex-col gap-1.5 text-start"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-sm font-semibold text-text-primary hover:underline">
                        {r.title}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${STATUS_BADGE_CLASS[d.status]}`}
                      >
                        {PAYMENT_STATUS_LABELS[d.status]}
                      </span>
                    </div>

                    <p className="tabular-nums text-xs text-text-secondary">
                      {r.payer || 'No client specified'} ·{' '}
                      {(r.sourceId && sourceById.get(r.sourceId)) || 'Unassigned'}
                      {r.expectedPaymentDate ? ` · Due ${r.expectedPaymentDate}` : ''}
                    </p>

                    {d.status !== 'cancelled' ? (
                      <div className="flex max-w-md items-center gap-2.5">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-subtle">
                          <div
                            className="h-full rounded-full bg-success-text"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="tabular-nums text-[11px] font-medium text-text-muted">
                          {formatMoney(d.amountReceived, r.currency)} /{' '}
                          {formatMoney(r.amountEarned, r.currency)} ({pct}%)
                        </span>
                      </div>
                    ) : null}
                  </button>

                  <div className="flex shrink-0 flex-wrap items-center gap-3 sm:flex-col sm:items-end sm:gap-1.5">
                    <div className="tabular-nums text-end">
                      <p className="text-[11px] text-text-muted">Outstanding</p>
                      <p
                        className={`text-base font-semibold ${
                          d.status === 'overdue' ? 'text-danger-text' : 'text-warning-text'
                        }`}
                      >
                        {d.outstandingBalance > 0
                          ? formatMoney(d.outstandingBalance, r.currency)
                          : 'Settled'}
                      </p>
                    </div>

                    {d.status !== 'cancelled' && d.outstandingBalance > 0 ? (
                      <button
                        type="button"
                        onClick={() => setPaymentTarget({ derived: d, editingPayment: null })}
                        className="pressable inline-flex min-h-9 cursor-pointer items-center gap-1 rounded-xl bg-accent px-3 text-xs font-semibold text-accent-ink hover:bg-accent-hover"
                      >
                        <Plus className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                        Record payment
                      </button>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Preserved Payment History */}
      <section aria-labelledby="payment-history-heading" className="card-surface overflow-hidden rounded-3xl">
        <div className="border-b border-border-subtle px-5 py-4 sm:px-6">
          <h2 id="payment-history-heading" className="text-base font-semibold text-text-primary">
            Payment history ({activeCurrency})
          </h2>
          <p className="text-xs text-text-secondary">
            Every partial or full payment recorded is preserved chronologically.
          </p>
        </div>

        {recentPaymentsHistory.length === 0 ? (
          <p className="px-6 py-8 text-center text-sm text-text-secondary">
            No payments recorded in {activeCurrency} yet.
          </p>
        ) : (
          <ul className="flex flex-col divide-y divide-border-subtle">
            {recentPaymentsHistory.map((p) => {
              const parent = derivedById.get(p.incomeRecordId);
              return (
                <li
                  key={p.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-text-primary">
                      {parent?.record.title ?? 'Income record'}
                    </p>
                    <p className="text-xs text-text-secondary">
                      <span className="tabular-nums">{p.dateReceived}</span>
                      {p.paymentMethod ? ` · ${p.paymentMethod}` : ''}
                      {p.notes ? ` · ${p.notes}` : ''}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <span className="tabular-nums text-sm font-semibold text-success-text">
                      +{formatMoney(p.amount, p.currency)}
                    </span>
                    {parent ? (
                      <button
                        type="button"
                        onClick={() => setPaymentTarget({ derived: parent, editingPayment: p })}
                        aria-label="Edit payment"
                        className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-subtle hover:text-text-primary"
                      >
                        <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => setPendingDeletePayment(p)}
                      aria-label="Delete payment"
                      className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-danger-bg hover:text-danger-text"
                    >
                      <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Modals */}
      <IncomeRecordFormModal
        open={newExpectedOpen}
        onClose={() => {
          setNewExpectedOpen(false);
          setEditingRecord(null);
        }}
        record={editingRecord?.record ?? null}
        sources={snapshot.sources}
        categories={snapshot.categories}
        crossLinks={crossLinks}
        defaultCurrency={activeCurrency}
        expectingOnly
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
          setNewExpectedOpen(true);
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

      <ConfirmDialog
        open={Boolean(pendingDeletePayment)}
        onClose={() => setPendingDeletePayment(null)}
        onConfirm={() => void handleConfirmDeletePayment()}
        title="Delete payment entry?"
        description={
          pendingDeletePayment
            ? `Remove the ${formatMoney(pendingDeletePayment.amount, pendingDeletePayment.currency)} payment from ${pendingDeletePayment.dateReceived}? The parent record's outstanding balance will recalculate automatically.`
            : ''
        }
        confirmLabel="Delete payment"
        busy={busy}
      />
    </div>
  );
}