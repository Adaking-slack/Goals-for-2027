import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Plus,
} from 'lucide-react';
import {
  computeIncomeDashboardSummary,
  deriveIncomeRecord,
  getPeriodRange,
  todayIsoDate,
} from './calculations';
import { PAYMENT_STATUS_LABELS, SUPPORTED_CURRENCIES } from './constants';
import { formatMoney, formatShortMoney } from './currency';
import { useIncome } from './useIncome';
import { STATUS_BADGE_CLASS } from './components/statusStyles';
import type { CurrencyCode } from './types';

type PeriodMode = 'week' | 'month' | 'quarter';

export function IncomeDashboardPage() {
  const { snapshot, activeCurrency, setActiveCurrency, loading, error, refresh } = useIncome();

  const [periodMode, setPeriodMode] = useState<PeriodMode>('month');

  const now = new Date();
  const range = useMemo(
    () => getPeriodRange(periodMode, now),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [periodMode, now.getFullYear(), now.getMonth(), now.getDate()],
  );

  // Always compute the current month summary separately so Monthly Target & Target Achieved
  // retain their monthly meaning even when Week or Quarter is selected.
  const monthRange = useMemo(
    () => getPeriodRange('month', now),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [now.getFullYear(), now.getMonth()],
  );

  const summary = useMemo(
    () =>
      computeIncomeDashboardSummary(
        snapshot.records,
        snapshot.payments,
        snapshot.sources,
        snapshot.targets,
        range,
        activeCurrency,
        periodMode,
      ),
    [
      snapshot.records,
      snapshot.payments,
      snapshot.sources,
      snapshot.targets,
      range,
      activeCurrency,
      periodMode,
    ],
  );

  const monthlySummary = useMemo(
    () =>
      computeIncomeDashboardSummary(
        snapshot.records,
        snapshot.payments,
        snapshot.sources,
        snapshot.targets,
        monthRange,
        activeCurrency,
        'month',
      ),
    [
      snapshot.records,
      snapshot.payments,
      snapshot.sources,
      snapshot.targets,
      monthRange,
      activeCurrency,
    ],
  );

  const sourceById = useMemo(
    () => new Map(snapshot.sources.map((s) => [s.id, s.name])),
    [snapshot.sources],
  );
  const categoryById = useMemo(
    () => new Map(snapshot.categories.map((c) => [c.id, c.name])),
    [snapshot.categories],
  );

  // Period-scoped category breakdown & Month-over-Month comparison (strictly in activeCurrency)
  const reporting = useMemo(() => {
    const today = todayIsoDate();
    const derivedActive = snapshot.records
      .filter((r) => !r.cancelled && r.currency === activeCurrency)
      .map((r) => deriveIncomeRecord(r, snapshot.payments, today));
    const validIds = new Set(derivedActive.map((d) => d.record.id));

    const earnedInRange = derivedActive.filter(
      (d) => d.record.dateEarned >= range.startDate && d.record.dateEarned <= range.endDate,
    );

    const catMap = new Map<
      string,
      { categoryId: string | null; categoryName: string; earned: number; received: number; count: number }
    >();
    for (const d of earnedInRange) {
      const key = d.record.categoryId ?? '__none__';
      const name =
        (d.record.categoryId && categoryById.get(d.record.categoryId)) || 'Uncategorized';
      const prev = catMap.get(key) ?? {
        categoryId: d.record.categoryId,
        categoryName: name,
        earned: 0,
        received: 0,
        count: 0,
      };
      prev.earned += d.record.amountEarned;
      prev.received += d.amountReceived;
      prev.count += 1;
      catMap.set(key, prev);
    }
    const byCategory = Array.from(catMap.values()).sort((a, b) => b.earned - a.earned);

    const refNow = new Date();
    const curYear = refNow.getFullYear();
    const curMonth = refNow.getMonth();
    const prevMonthDate = new Date(curYear, curMonth - 1, 1);
    const curYm = `${curYear}-${String(curMonth + 1).padStart(2, '0')}`;
    const prevYm = `${prevMonthDate.getFullYear()}-${String(prevMonthDate.getMonth() + 1).padStart(2, '0')}`;

    const sumEarnedPrefix = (prefix: string) =>
      derivedActive
        .filter((d) => d.record.dateEarned.startsWith(prefix))
        .reduce((s, d) => s + d.record.amountEarned, 0);
    const sumReceivedPrefix = (prefix: string) =>
      snapshot.payments
        .filter(
          (p) =>
            p.currency === activeCurrency &&
            validIds.has(p.incomeRecordId) &&
            p.dateReceived.startsWith(prefix),
        )
        .reduce((s, p) => s + p.amount, 0);

    return {
      byCategory,
      curMonthLabel: new Intl.DateTimeFormat(undefined, { month: 'short', year: 'numeric' }).format(
        refNow,
      ),
      prevMonthLabel: new Intl.DateTimeFormat(undefined, { month: 'short', year: 'numeric' }).format(
        prevMonthDate,
      ),
      curMonthEarned: sumEarnedPrefix(curYm),
      curMonthReceived: sumReceivedPrefix(curYm),
      prevMonthEarned: sumEarnedPrefix(prevYm),
      prevMonthReceived: sumReceivedPrefix(prevYm),
    };
  }, [snapshot.records, snapshot.payments, activeCurrency, range, categoryById]);

  const maxCategoryVal = Math.max(1, ...reporting.byCategory.map((c) => c.earned));
  const maxSourceVal = Math.max(1, ...summary.bySource.map((s) => s.earned));

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
      {/* Header sits directly on the main blue page background — no decorative card container */}
      <header className="flex flex-col gap-4 pt-1">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <h1 className="text-balance text-2xl font-semibold tracking-tight text-white drop-shadow-[0_1px_12px_rgba(12,32,74,0.45)] sm:text-3xl">
              Income & Earnings
            </h1>
            <p className="text-pretty mt-1 max-w-[65ch] text-sm leading-relaxed text-white/90 drop-shadow-[0_1px_8px_rgba(12,32,74,0.4)] sm:text-base">
              Track money earned, money actually received, outstanding balances, and progress
              toward your financial targets.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            <select
              aria-label="Active currency"
              value={activeCurrency}
              onChange={(e) => setActiveCurrency(e.target.value as CurrencyCode)}
              className="min-h-11 rounded-xl border border-white/40 bg-white/80 px-3 text-base font-semibold text-text-primary backdrop-blur-md sm:text-sm dark:border-white/20 dark:bg-slate-900/70"
            >
              {SUPPORTED_CURRENCIES.map((cur) => (
                <option key={cur.code} value={cur.code}>
                  {cur.symbol} {cur.code}
                </option>
              ))}
            </select>

            <Link
              to="/income/records?new=1"
              className="pressable inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink shadow-[0_6px_18px_rgba(18,48,108,0.28)] hover:bg-accent-hover"
            >
              <Plus className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
              Record income
            </Link>
          </div>
        </div>

        {/* Period-selection controls: Week, Month, Quarter */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            role="group"
            aria-label="Reporting period"
            className="inline-flex rounded-xl bg-white/25 p-1 backdrop-blur-md dark:bg-white/10"
          >
            {(['week', 'month', 'quarter'] as PeriodMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setPeriodMode(mode)}
                aria-pressed={periodMode === mode}
                className={`pressable min-h-8 cursor-pointer rounded-lg px-3.5 text-xs font-semibold capitalize ${
                  periodMode === mode
                    ? 'bg-white text-[#154287] shadow-sm dark:bg-accent-soft dark:text-accent-text'
                    : 'text-white/95 hover:bg-white/15'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>

          <span className="tabular-nums text-xs font-medium text-white/90 drop-shadow-[0_1px_6px_rgba(12,32,74,0.4)]">
            {range.label} · {activeCurrency} only
          </span>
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

      {/* Financial Metrics Cards (4 retained: Income Earned, Outstanding, Monthly Target, Target Achieved) */}
      <section aria-label="Financial overview">
        <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <li className="card-surface rounded-2xl p-4 sm:p-5">
            <p className="text-xs font-medium text-text-secondary">Income earned</p>
            <p className="tabular-nums mt-1 text-xl font-semibold tracking-tight text-text-primary">
              {loading ? '—' : formatMoney(summary.earned, activeCurrency)}
            </p>
            <p className="mt-0.5 text-[11px] text-text-muted">{range.label}</p>
          </li>

          <li className="card-surface rounded-2xl p-4 sm:p-5">
            <p className="text-xs font-medium text-text-secondary">Outstanding</p>
            <p className="tabular-nums mt-1 text-xl font-semibold tracking-tight text-warning-text">
              {loading ? '—' : formatMoney(summary.outstanding, activeCurrency)}
            </p>
            <p className="mt-0.5 text-[11px] text-text-muted">Unpaid balance owed</p>
          </li>

          <li className="card-surface rounded-2xl p-4 sm:p-5">
            <p className="text-xs font-medium text-text-secondary">Monthly target</p>
            <p className="tabular-nums mt-1 text-xl font-semibold tracking-tight text-text-primary">
              {loading
                ? '—'
                : monthlySummary.activeTarget
                  ? formatMoney(monthlySummary.activeTarget.targetAmount, activeCurrency)
                  : 'Not set'}
            </p>
            <p className="mt-0.5 text-[11px] text-text-muted">
              {monthlySummary.activeTarget
                ? `Based on ${monthlySummary.activeTarget.measurement}`
                : 'Set in Income Targets'}
            </p>
          </li>

          <li className="card-surface rounded-2xl p-4 sm:p-5">
            <p className="text-xs font-medium text-text-secondary">Target achieved</p>
            <p className="tabular-nums mt-1 text-xl font-semibold tracking-tight text-accent-text">
              {loading
                ? '—'
                : monthlySummary.activeTarget
                  ? `${monthlySummary.targetProgressPct}%`
                  : '—'}
            </p>
            <p className="tabular-nums mt-0.5 text-[11px] text-text-muted">
              {monthlySummary.activeTarget
                ? `${formatShortMoney(monthlySummary.targetRemaining, activeCurrency)} remaining`
                : 'No target active'}
            </p>
          </li>
        </ul>
      </section>

      {/* Monthly Target Progress Bar */}
      <section aria-labelledby="target-progress-heading" className="card-surface flex flex-col gap-3 rounded-3xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 id="target-progress-heading" className="text-base font-semibold text-text-primary">
              Monthly target progress
            </h2>
            <p className="text-xs text-text-secondary">
              {monthlySummary.activeTarget
                ? `Measured on income ${monthlySummary.activeTarget.measurement} (${monthRange.label} · ${activeCurrency})`
                : `No monthly target configured for ${monthRange.label} (${activeCurrency}) yet.`}
            </p>
          </div>
          <Link
            to="/income/targets"
            className="inline-flex items-center gap-1 text-xs font-semibold text-accent-text hover:underline whitespace-nowrap"
          >
            Manage targets
            <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          </Link>
        </div>

        <div
          className="h-3 w-full overflow-hidden rounded-full bg-subtle"
          role="progressbar"
          aria-valuenow={monthlySummary.activeTarget ? monthlySummary.targetProgressPct : 0}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Monthly income target completion"
        >
          <div
            className="h-full rounded-full bg-accent transition-[width] duration-300 ease-[var(--ease-out)] motion-reduce:transition-none"
            style={{
              width: `${
                monthlySummary.activeTarget && monthlySummary.targetProgressPct > 0
                  ? Math.max(4, monthlySummary.targetProgressPct)
                  : 0
              }%`,
            }}
          />
        </div>

        {monthlySummary.activeTarget ? (
          <div className="tabular-nums flex flex-wrap justify-between gap-2 text-xs text-text-secondary">
            <span>
              {formatMoney(monthlySummary.targetActual, activeCurrency)}{' '}
              {monthlySummary.activeTarget.measurement}
            </span>
            <span>
              {formatMoney(monthlySummary.targetRemaining, activeCurrency)} remaining of{' '}
              {formatMoney(monthlySummary.activeTarget.targetAmount, activeCurrency)}
            </span>
          </div>
        ) : null}
      </section>

      {/* Income by Source + Income by Category */}
      <div className="grid gap-4 lg:grid-cols-2">
        <section
          aria-labelledby="income-source-heading"
          className="card-surface flex flex-col gap-4 rounded-3xl p-5 sm:p-6"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 id="income-source-heading" className="text-base font-semibold text-text-primary">
                Income by source
              </h2>
              <p className="text-xs text-text-secondary">
                Select any source to view its records.
              </p>
            </div>
            <Link
              to="/income/sources"
              className="text-xs font-semibold text-accent-text hover:underline whitespace-nowrap"
            >
              Sources
            </Link>
          </div>

          {summary.bySource.length === 0 ? (
            <div className="rounded-2xl bg-subtle p-5 text-sm text-text-secondary">
              No source earnings in {range.label} yet.
            </div>
          ) : (
            <ul className="flex flex-col gap-2.5">
              {summary.bySource.map((row) => {
                const widthPct = row.earned === 0 ? 0 : Math.max(6, (row.earned / maxSourceVal) * 100);
                return (
                  <li key={row.sourceId ?? '__unassigned__'}>
                    <Link
                      to={
                        row.sourceId
                          ? `/income/records?source=${encodeURIComponent(row.sourceId)}`
                          : '/income/records'
                      }
                      className="pressable flex flex-col gap-1.5 rounded-2xl bg-subtle p-3 hover:bg-accent-soft"
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="truncate text-xs font-semibold text-text-primary">
                          {row.sourceName}
                        </span>
                        <span className="tabular-nums shrink-0 text-xs font-semibold text-accent-text">
                          {formatMoney(row.earned, activeCurrency)}
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-surface" aria-hidden="true">
                        <div
                          className="h-full rounded-full bg-accent"
                          style={{ width: `${widthPct}%` }}
                        />
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section
          aria-labelledby="income-category-heading"
          className="card-surface flex flex-col gap-4 rounded-3xl p-5 sm:p-6"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 id="income-category-heading" className="text-base font-semibold text-text-primary">
                Income by category
              </h2>
              <p className="text-xs text-text-secondary">
                Earnings in {range.label} ({activeCurrency}).
              </p>
            </div>
            <Link
              to="/income/records"
              className="text-xs font-semibold text-accent-text hover:underline whitespace-nowrap"
            >
              All records
            </Link>
          </div>

          {reporting.byCategory.length === 0 ? (
            <p className="rounded-2xl bg-subtle p-4 text-sm text-text-secondary">
              No categorized earnings in this period yet.
            </p>
          ) : (
            <ul className="flex flex-col gap-2.5">
              {reporting.byCategory.map((row) => {
                const widthPct =
                  row.earned === 0 ? 0 : Math.max(6, (row.earned / maxCategoryVal) * 100);
                return (
                  <li key={row.categoryId ?? '__none__'}>
                    <Link
                      to={`/income/records?category=${encodeURIComponent(row.categoryId ?? '__none__')}`}
                      className="pressable flex flex-col gap-1.5 rounded-2xl bg-subtle p-3 hover:bg-accent-soft"
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="truncate text-xs font-semibold text-text-primary">
                          {row.categoryName} ({row.count})
                        </span>
                        <span className="tabular-nums shrink-0 text-xs font-semibold text-accent-text">
                          {formatMoney(row.earned, activeCurrency)}
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-surface" aria-hidden="true">
                        <div
                          className="h-full rounded-full bg-accent"
                          style={{ width: `${widthPct}%` }}
                        />
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {/* Period Comparison: Month over Month only */}
      <section
        aria-labelledby="period-comparison-heading"
        className="card-surface flex flex-col gap-4 rounded-3xl p-5 sm:p-6"
      >
        <div>
          <h2 id="period-comparison-heading" className="text-base font-semibold text-text-primary">
            Month-over-month comparison ({activeCurrency})
          </h2>
          <p className="text-xs text-text-secondary">
            Compare the current month against the previous month.
          </p>
        </div>

        <div className="tabular-nums grid gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-2 rounded-2xl bg-subtle p-4">
            <p className="text-xs font-semibold text-text-primary">{reporting.curMonthLabel}</p>
            <div className="flex justify-between gap-2 text-xs">
              <span className="text-text-secondary">Earned</span>
              <span className="font-semibold text-text-primary">
                {formatMoney(reporting.curMonthEarned, activeCurrency)}
              </span>
            </div>
            <div className="flex justify-between gap-2 text-xs">
              <span className="text-text-secondary">Received</span>
              <span className="font-semibold text-success-text">
                {formatMoney(reporting.curMonthReceived, activeCurrency)}
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-2 rounded-2xl bg-subtle p-4">
            <p className="text-xs font-semibold text-text-primary">{reporting.prevMonthLabel}</p>
            <div className="flex justify-between gap-2 text-xs">
              <span className="text-text-secondary">Earned</span>
              <span className="font-medium text-text-primary">
                {formatMoney(reporting.prevMonthEarned, activeCurrency)}
              </span>
            </div>
            <div className="flex justify-between gap-2 text-xs">
              <span className="text-text-secondary">Received</span>
              <span className="font-medium text-success-text">
                {formatMoney(reporting.prevMonthReceived, activeCurrency)}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Recent Activity + Upcoming & Outstanding Payments */}
      <div className="grid gap-4 lg:grid-cols-2">
        <section
          aria-labelledby="recent-income-heading"
          className="card-surface flex flex-col gap-4 rounded-3xl p-5 sm:p-6"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 id="recent-income-heading" className="text-base font-semibold text-text-primary">
              Recent income activity
            </h2>
            <Link
              to="/income/records"
              className="text-xs font-semibold text-accent-text hover:underline whitespace-nowrap"
            >
              View all
            </Link>
          </div>

          {summary.recentRecords.length === 0 ? (
            <p className="rounded-2xl bg-subtle p-4 text-sm text-text-secondary">
              No income records added yet.
            </p>
          ) : (
            <ul className="flex flex-col gap-2">
              {summary.recentRecords.map((d) => (
                <li key={d.record.id}>
                  <Link
                    to={`/income/records?item=${encodeURIComponent(d.record.id)}`}
                    className="pressable flex items-center justify-between gap-3 rounded-2xl bg-subtle px-3.5 py-3 hover:bg-accent-soft"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-text-primary">
                        {d.record.title}
                      </p>
                      <p className="tabular-nums text-xs text-text-secondary">
                        {(d.record.sourceId && sourceById.get(d.record.sourceId)) || 'Unassigned'} ·{' '}
                        {d.record.dateEarned}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <span className="tabular-nums text-sm font-semibold text-text-primary">
                        {formatMoney(d.record.amountEarned, d.record.currency)}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${STATUS_BADGE_CLASS[d.status]}`}
                      >
                        {PAYMENT_STATUS_LABELS[d.status]}
                      </span>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section
          aria-labelledby="outstanding-payments-heading"
          className="card-surface flex flex-col gap-4 rounded-3xl p-5 sm:p-6"
        >
          <div className="flex items-center justify-between gap-2">
            <h2
              id="outstanding-payments-heading"
              className="text-base font-semibold text-text-primary"
            >
              Upcoming & outstanding payments
            </h2>
            <Link
              to="/income/payments"
              className="text-xs font-semibold text-accent-text hover:underline whitespace-nowrap"
            >
              Payment Tracker
            </Link>
          </div>

          {summary.outstandingRecords.length === 0 ? (
            <p className="rounded-2xl bg-subtle p-4 text-sm text-text-secondary">
              No outstanding payments owed right now.
            </p>
          ) : (
            <ul className="flex flex-col gap-2">
              {summary.outstandingRecords.map((d) => (
                <li key={d.record.id}>
                  <Link
                    to={`/income/payments?item=${encodeURIComponent(d.record.id)}`}
                    className="pressable flex items-center justify-between gap-3 rounded-2xl bg-subtle px-3.5 py-3 hover:bg-accent-soft"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-text-primary">
                        {d.record.title}
                      </p>
                      <p className="tabular-nums text-xs text-text-secondary">
                        Received {formatShortMoney(d.amountReceived, d.record.currency)} of{' '}
                        {formatShortMoney(d.record.amountEarned, d.record.currency)}
                        {d.record.expectedPaymentDate
                          ? ` · Due ${d.record.expectedPaymentDate}`
                          : ''}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <span className="tabular-nums text-sm font-semibold text-warning-text">
                        {formatMoney(d.outstandingBalance, d.record.currency)}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${STATUS_BADGE_CLASS[d.status]}`}
                      >
                        {PAYMENT_STATUS_LABELS[d.status]}
                      </span>
                    </div>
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
