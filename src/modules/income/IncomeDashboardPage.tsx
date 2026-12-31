import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Clock,
  Download,
  Layers,
  Plus,
  ReceiptText,
  Target,
  Wallet,
} from 'lucide-react';
import {
  computeIncomeDashboardSummary,
  deriveIncomeRecord,
  getPeriodRange,
  todayIsoDate,
} from './calculations';
import { PAYMENT_STATUS_LABELS, SUPPORTED_CURRENCIES } from './constants';
import { formatMoney, formatShortMoney } from './currency';
import { exportIncomeRecordsCsv } from './exportCsv';
import { useIncome } from './useIncome';
import { IncomeNav } from './components/IncomeNav';
import { STATUS_BADGE_CLASS } from './components/statusStyles';
import type { CurrencyCode } from './types';

type PeriodMode = 'week' | 'month' | 'quarter' | 'year' | 'custom';

const QUICK_ACTIONS = [
  { label: 'Add income source', to: '/income/sources?new=1', icon: Layers },
  { label: 'Set income target', to: '/income/targets?new=1', icon: Target },
  { label: 'Record payment', to: '/income/payments?new=1', icon: ReceiptText },
  { label: 'Outstanding payments', to: '/income/payments?status=outstanding', icon: Clock },
] as const;

export function IncomeDashboardPage() {
  const { snapshot, activeCurrency, setActiveCurrency, loading, error, refresh } = useIncome();

  const [periodMode, setPeriodMode] = useState<PeriodMode>('month');
  const [customStart, setCustomStart] = useState<string>(() => {
    const today = todayIsoDate();
    return `${today.slice(0, 7)}-01`;
  });
  const [customEnd, setCustomEnd] = useState<string>(() => todayIsoDate());

  const range = useMemo(
    () => getPeriodRange(periodMode, new Date(), customStart, customEnd),
    [periodMode, customStart, customEnd],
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

  const sourceById = useMemo(
    () => new Map(snapshot.sources.map((s) => [s.id, s.name])),
    [snapshot.sources],
  );
  const categoryById = useMemo(
    () => new Map(snapshot.categories.map((c) => [c.id, c.name])),
    [snapshot.categories],
  );

  // Period-scoped category breakdown & MoM / YoY comparisons (strictly in activeCurrency)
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

    const now = new Date();
    const curYear = now.getFullYear();
    const curMonth = now.getMonth();
    const prevMonthDate = new Date(curYear, curMonth - 1, 1);
    const curYm = `${curYear}-${String(curMonth + 1).padStart(2, '0')}`;
    const prevYm = `${prevMonthDate.getFullYear()}-${String(prevMonthDate.getMonth() + 1).padStart(2, '0')}`;
    const prevYearStr = String(curYear - 1);
    const curYearStr = String(curYear);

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
      earnedInRange,
      byCategory,
      curMonthLabel: new Intl.DateTimeFormat(undefined, { month: 'short', year: 'numeric' }).format(
        now,
      ),
      prevMonthLabel: new Intl.DateTimeFormat(undefined, { month: 'short', year: 'numeric' }).format(
        prevMonthDate,
      ),
      curMonthEarned: sumEarnedPrefix(curYm),
      curMonthReceived: sumReceivedPrefix(curYm),
      prevMonthEarned: sumEarnedPrefix(prevYm),
      prevMonthReceived: sumReceivedPrefix(prevYm),
      curYearLabel: curYearStr,
      prevYearLabel: prevYearStr,
      curYearEarned: sumEarnedPrefix(curYearStr),
      curYearReceived: sumReceivedPrefix(curYearStr),
      prevYearEarned: sumEarnedPrefix(prevYearStr),
      prevYearReceived: sumReceivedPrefix(prevYearStr),
    };
  }, [snapshot.records, snapshot.payments, activeCurrency, range, categoryById]);

  const maxCategoryVal = Math.max(1, ...reporting.byCategory.map((c) => c.earned));

  const maxTimeSeriesVal = Math.max(
    1,
    ...summary.timeSeries.map((pt) => Math.max(pt.earned, pt.received)),
  );
  const maxSourceVal = Math.max(1, ...summary.bySource.map((s) => s.earned));

  const handleExportPeriodCsv = () => {
    exportIncomeRecordsCsv(
      reporting.earnedInRange,
      { sourceById, categoryById },
      `lifeos-income-${activeCurrency}-${range.startDate}-to-${range.endDate}`,
    );
  };

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
      {/* Header */}
      <header className="card-surface flex flex-col gap-5 rounded-3xl p-5 sm:p-7">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex min-w-0 items-start gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-accent-soft text-accent-text shadow-[inset_0_1px_0_rgba(255,255,255,0.78)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]">
              <Wallet className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h1 className="text-balance text-2xl font-semibold tracking-tight text-text-primary sm:text-3xl">
                Income & Earnings
              </h1>
              <p className="text-pretty max-w-[65ch] text-sm leading-relaxed text-text-secondary sm:text-base">
                Track money earned, money actually received, outstanding balances, and progress
                toward your financial targets.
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
              {SUPPORTED_CURRENCIES.map((cur) => (
                <option key={cur.code} value={cur.code}>
                  {cur.symbol} {cur.code}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleExportPeriodCsv}
              disabled={reporting.earnedInRange.length === 0}
              className="pressable inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-border-strong bg-subtle px-3.5 text-sm font-medium text-text-primary hover:bg-accent-soft disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Download className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              Export CSV
            </button>

            <Link
              to="/income/records?new=1"
              className="pressable inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink hover:bg-accent-hover"
            >
              <Plus className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
              Record income
            </Link>
          </div>
        </div>

        {/* Period Switcher + Quick Actions */}
        <div className="flex flex-col gap-3 border-t border-border-subtle pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div
              role="group"
              aria-label="Reporting period"
              className="inline-flex flex-wrap rounded-xl bg-subtle p-1"
            >
              {(['week', 'month', 'quarter', 'year', 'custom'] as PeriodMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setPeriodMode(mode)}
                  aria-pressed={periodMode === mode}
                  className={`pressable min-h-8 cursor-pointer rounded-lg px-3 text-xs font-semibold capitalize ${
                    periodMode === mode
                      ? 'bg-accent-soft text-accent-text'
                      : 'text-text-secondary hover:text-text-primary'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>

            <span className="tabular-nums text-xs font-medium text-text-muted">
              {range.label} · {activeCurrency} only
            </span>
          </div>

          {periodMode === 'custom' ? (
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 text-xs text-text-secondary">
                <span>From</span>
                <input
                  type="date"
                  value={customStart}
                  onChange={(e) => setCustomStart(e.target.value)}
                  className="min-h-9 rounded-xl border border-border-subtle bg-surface px-2.5 text-base text-text-primary sm:text-xs"
                />
              </label>
              <label className="inline-flex items-center gap-1.5 text-xs text-text-secondary">
                <span>To</span>
                <input
                  type="date"
                  value={customEnd}
                  onChange={(e) => setCustomEnd(e.target.value)}
                  className="min-h-9 rounded-xl border border-border-subtle bg-surface px-2.5 text-base text-text-primary sm:text-xs"
                />
              </label>
            </div>
          ) : null}

          <nav aria-label="Income quick actions" className="flex flex-wrap gap-2">
            {QUICK_ACTIONS.map((action) => {
              const Icon = action.icon;
              return (
                <Link
                  key={action.label}
                  to={action.to}
                  className="pressable inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-border-strong bg-subtle px-3 text-xs font-medium text-text-primary hover:bg-accent-soft hover:text-accent-text"
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span className="whitespace-nowrap">{action.label}</span>
                </Link>
              );
            })}
          </nav>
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

      {/* A. Financial Overview Cards (Earned vs Received vs Outstanding) */}
      <section aria-label="Financial overview">
        <ul className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          <li className="card-surface rounded-2xl p-4">
            <p className="text-xs font-medium text-text-secondary">Income earned</p>
            <p className="tabular-nums mt-1 text-xl font-semibold tracking-tight text-text-primary">
              {loading ? '—' : formatMoney(summary.earned, activeCurrency)}
            </p>
            <p className="mt-0.5 text-[11px] text-text-muted">In selected period</p>
          </li>

          <li className="card-surface rounded-2xl p-4">
            <p className="text-xs font-medium text-text-secondary">Income received</p>
            <p className="tabular-nums mt-1 text-xl font-semibold tracking-tight text-success-text">
              {loading ? '—' : formatMoney(summary.received, activeCurrency)}
            </p>
            <p className="mt-0.5 text-[11px] text-text-muted">Actual cash received</p>
          </li>

          <li className="card-surface rounded-2xl p-4">
            <p className="text-xs font-medium text-text-secondary">Outstanding</p>
            <p className="tabular-nums mt-1 text-xl font-semibold tracking-tight text-warning-text">
              {loading ? '—' : formatMoney(summary.outstanding, activeCurrency)}
            </p>
            <p className="mt-0.5 text-[11px] text-text-muted">Unpaid balance owed</p>
          </li>

          <li className="card-surface rounded-2xl p-4">
            <p className="text-xs font-medium text-text-secondary">
              {periodMode === 'year' ? 'Annual target' : 'Monthly target'}
            </p>
            <p className="tabular-nums mt-1 text-xl font-semibold tracking-tight text-text-primary">
              {loading
                ? '—'
                : summary.activeTarget
                  ? formatMoney(summary.activeTarget.targetAmount, activeCurrency)
                  : 'Not set'}
            </p>
            <p className="mt-0.5 text-[11px] text-text-muted">
              {summary.activeTarget
                ? `Based on ${summary.activeTarget.measurement}`
                : 'Set in Income Targets'}
            </p>
          </li>

          <li className="card-surface col-span-2 rounded-2xl p-4 lg:col-span-1">
            <p className="text-xs font-medium text-text-secondary">Target achieved</p>
            <p className="tabular-nums mt-1 text-xl font-semibold tracking-tight text-accent-text">
              {loading
                ? '—'
                : summary.activeTarget
                  ? `${summary.targetProgressPct}%`
                  : '—'}
            </p>
            <p className="tabular-nums mt-0.5 text-[11px] text-text-muted">
              {summary.activeTarget
                ? `${formatShortMoney(summary.targetRemaining, activeCurrency)} remaining`
                : 'No target active'}
            </p>
          </li>
        </ul>
      </section>

      {/* D. Monthly/Annual Target Progress Bar */}
      <section aria-labelledby="target-progress-heading" className="card-surface flex flex-col gap-3 rounded-3xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 id="target-progress-heading" className="text-base font-semibold text-text-primary">
              {periodMode === 'year' ? 'Annual target progress' : 'Monthly target progress'}
            </h2>
            <p className="text-xs text-text-secondary">
              {summary.activeTarget
                ? `Measured on income ${summary.activeTarget.measurement} (${activeCurrency})`
                : `No ${periodMode === 'year' ? 'annual' : 'monthly'} target configured for ${activeCurrency} yet.`}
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
          aria-valuenow={summary.activeTarget ? summary.targetProgressPct : 0}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Income target completion"
        >
          <div
            className="h-full rounded-full bg-accent transition-[width] duration-300 ease-[var(--ease-out)] motion-reduce:transition-none"
            style={{
              width: `${
                summary.activeTarget && summary.targetProgressPct > 0
                  ? Math.max(4, summary.targetProgressPct)
                  : 0
              }%`,
            }}
          />
        </div>

        {summary.activeTarget ? (
          <div className="tabular-nums flex flex-wrap justify-between gap-2 text-xs text-text-secondary">
            <span>
              {formatMoney(summary.targetActual, activeCurrency)} {summary.activeTarget.measurement}
            </span>
            <span>
              {formatMoney(summary.targetRemaining, activeCurrency)} remaining of{' '}
              {formatMoney(summary.activeTarget.targetAmount, activeCurrency)}
            </span>
          </div>
        ) : null}
      </section>

      {/* B. Income Over Time + C. Income by Source */}
      <div className="grid gap-4 lg:grid-cols-12">
        <section
          aria-labelledby="income-time-heading"
          className="card-surface flex flex-col gap-4 rounded-3xl p-5 sm:p-6 lg:col-span-7"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 id="income-time-heading" className="text-base font-semibold text-text-primary">
                Income over time
              </h2>
              <p className="text-xs text-text-secondary">
                Comparing income earned vs. actual cash received ({range.label}).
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

          {summary.timeSeries.length === 0 ? (
            <div className="rounded-2xl bg-subtle p-5 text-sm text-text-secondary">
              No income recorded in this period yet. Record your first income entry to see earned
              vs. received trends here.
            </div>
          ) : (
            <div className="flex items-end gap-2 overflow-x-auto pt-4 pb-1">
              {summary.timeSeries.map((pt) => {
                const earnedPct = pt.earned === 0 ? 0 : Math.max(6, (pt.earned / maxTimeSeriesVal) * 100);
                const receivedPct =
                  pt.received === 0 ? 0 : Math.max(6, (pt.received / maxTimeSeriesVal) * 100);
                return (
                  <div
                    key={pt.bucketKey}
                    className="flex min-w-12 flex-1 flex-col items-center gap-1.5"
                  >
                    <div className="flex h-36 w-full items-end justify-center gap-1">
                      <div
                        title={`Earned: ${formatMoney(pt.earned, activeCurrency)}`}
                        className="w-3 rounded-t-md bg-accent"
                        style={{ height: `${earnedPct}%` }}
                      />
                      <div
                        title={`Received: ${formatMoney(pt.received, activeCurrency)}`}
                        className="w-3 rounded-t-md bg-success-text"
                        style={{ height: `${receivedPct}%` }}
                      />
                    </div>
                    <span className="tabular-nums text-[10px] font-medium text-text-muted whitespace-nowrap">
                      {pt.label}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section
          aria-labelledby="income-source-heading"
          className="card-surface flex flex-col gap-4 rounded-3xl p-5 sm:p-6 lg:col-span-5"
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
      </div>

      {/* Category Breakdown & Period Comparisons */}
      <div className="grid gap-4 lg:grid-cols-2">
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

        <section
          aria-labelledby="period-comparison-heading"
          className="card-surface flex flex-col gap-4 rounded-3xl p-5 sm:p-6"
        >
          <div>
            <h2 id="period-comparison-heading" className="text-base font-semibold text-text-primary">
              Period comparisons ({activeCurrency})
            </h2>
            <p className="text-xs text-text-secondary">
              Compare current month and year totals against the previous period.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="tabular-nums flex flex-col gap-2 rounded-2xl bg-subtle p-4">
              <p className="text-xs font-semibold text-text-primary">Month over month</p>
              <div className="flex justify-between gap-2 text-xs">
                <span className="text-text-secondary">{reporting.curMonthLabel}</span>
                <span className="font-semibold text-success-text">
                  {formatShortMoney(reporting.curMonthReceived, activeCurrency)} rec.
                </span>
              </div>
              <div className="flex justify-between gap-2 text-[11px] text-text-muted">
                <span>Earned</span>
                <span>{formatMoney(reporting.curMonthEarned, activeCurrency)}</span>
              </div>
              <div className="border-t border-border-subtle pt-2">
                <div className="flex justify-between gap-2 text-xs">
                  <span className="text-text-secondary">{reporting.prevMonthLabel}</span>
                  <span className="font-medium text-text-primary">
                    {formatShortMoney(reporting.prevMonthReceived, activeCurrency)} rec.
                  </span>
                </div>
                <div className="mt-1 flex justify-between gap-2 text-[11px] text-text-muted">
                  <span>Earned</span>
                  <span>{formatMoney(reporting.prevMonthEarned, activeCurrency)}</span>
                </div>
              </div>
            </div>

            <div className="tabular-nums flex flex-col gap-2 rounded-2xl bg-subtle p-4">
              <p className="text-xs font-semibold text-text-primary">Year over year</p>
              <div className="flex justify-between gap-2 text-xs">
                <span className="text-text-secondary">{reporting.curYearLabel}</span>
                <span className="font-semibold text-success-text">
                  {formatShortMoney(reporting.curYearReceived, activeCurrency)} rec.
                </span>
              </div>
              <div className="flex justify-between gap-2 text-[11px] text-text-muted">
                <span>Earned</span>
                <span>{formatMoney(reporting.curYearEarned, activeCurrency)}</span>
              </div>
              <div className="border-t border-border-subtle pt-2">
                <div className="flex justify-between gap-2 text-xs">
                  <span className="text-text-secondary">{reporting.prevYearLabel}</span>
                  <span className="font-medium text-text-primary">
                    {formatShortMoney(reporting.prevYearReceived, activeCurrency)} rec.
                  </span>
                </div>
                <div className="mt-1 flex justify-between gap-2 text-[11px] text-text-muted">
                  <span>Earned</span>
                  <span>{formatMoney(reporting.prevYearEarned, activeCurrency)}</span>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* E. Recent Activity + F. Upcoming & Outstanding Payments */}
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
