import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ExternalLink,
  Pencil,
  Plus,
  Target,
  Trash2,
} from 'lucide-react';
import { ConfirmDialog } from '@/modules/content/components/ConfirmDialog';
import { ModalShell } from '@/modules/content/components/ModalShell';
import { MONTH_NAMES, SUPPORTED_CURRENCIES } from '../constants';
import { deriveIncomeRecord, todayIsoDate } from '../calculations';
import { formatMoney, formatShortMoney } from '../currency';
import { incomeRepository, type IncomeCrossLinks } from '../repository';
import { useIncome } from '../useIncome';
import { IncomeNav } from '../components/IncomeNav';
import type {
  CurrencyCode,
  IncomeTarget,
  TargetMeasurement,
  TargetPeriodType,
} from '../types';

export function IncomeTargetsPage() {
  const { snapshot, activeCurrency, setActiveCurrency, loading, error, refresh } = useIncome();
  const [searchParams, setSearchParams] = useSearchParams();

  const currentYear = new Date().getFullYear();
  const [selectedYear, setSelectedYear] = useState(currentYear);
  const [crossLinks, setCrossLinks] = useState<IncomeCrossLinks>({ contentItems: [], goals: [] });

  // Target modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTarget, setEditingTarget] = useState<IncomeTarget | null>(null);
  const [periodType, setPeriodType] = useState<TargetPeriodType>('monthly');
  const [yearInput, setYearInput] = useState(currentYear);
  const [monthInput, setMonthInput] = useState(new Date().getMonth() + 1);
  const [amountInput, setAmountInput] = useState('');
  const [currencyInput, setCurrencyInput] = useState<CurrencyCode>(activeCurrency);
  const [measurementInput, setMeasurementInput] = useState<TargetMeasurement>('received');
  const [linkedGoalId, setLinkedGoalId] = useState('');
  const [notesInput, setNotesInput] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [pendingDelete, setPendingDelete] = useState<IncomeTarget | null>(null);

  useEffect(() => {
    void incomeRepository
      .loadCrossLinks()
      .then(setCrossLinks)
      .catch(() => {
        // Non-fatal
      });
  }, []);

  const openNewModal = (
    defaultPeriod: TargetPeriodType = 'monthly',
    defaultMonth: number | null = new Date().getMonth() + 1,
  ) => {
    setEditingTarget(null);
    setPeriodType(defaultPeriod);
    setYearInput(selectedYear);
    setMonthInput(defaultMonth ?? 1);
    setAmountInput('');
    setCurrencyInput(activeCurrency);
    setMeasurementInput('received');
    setLinkedGoalId('');
    setNotesInput('');
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (t: IncomeTarget) => {
    setEditingTarget(t);
    setPeriodType(t.periodType);
    setYearInput(t.year);
    setMonthInput(t.month ?? 1);
    setAmountInput(String(t.targetAmount));
    setCurrencyInput(t.currency);
    setMeasurementInput(t.measurement);
    setLinkedGoalId(t.linkedGoalId ?? '');
    setNotesInput(t.notes);
    setFormError(null);
    setModalOpen(true);
  };

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      openNewModal('monthly', new Date().getMonth() + 1);
      const next = new URLSearchParams(searchParams);
      next.delete('new');
      setSearchParams(next, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const yearOptions = useMemo(() => {
    const years = new Set<number>([currentYear - 1, currentYear, currentYear + 1, selectedYear]);
    for (const r of snapshot.records) {
      const y = Number(r.dateEarned.slice(0, 4));
      if (y > 2000) years.add(y);
    }
    for (const t of snapshot.targets) {
      if (t.year > 2000) years.add(t.year);
    }
    return Array.from(years).sort((a, b) => a - b);
  }, [currentYear, selectedYear, snapshot.records, snapshot.targets]);

  const goalById = useMemo(
    () => new Map(crossLinks.goals.map((g) => [g.id, g.title])),
    [crossLinks.goals],
  );

  // Compute earned & received strictly in activeCurrency per year and per month
  const actuals = useMemo(() => {
    const today = todayIsoDate();
    const validRecords = snapshot.records
      .filter((r) => !r.cancelled && r.currency === activeCurrency)
      .map((r) => deriveIncomeRecord(r, snapshot.payments, today));
    const validIds = new Set(validRecords.map((d) => d.record.id));

    const earnedByMonth = new Map<string, number>(); // YYYY-MM -> earned
    const receivedByMonth = new Map<string, number>(); // YYYY-MM -> received
    const earnedByYear = new Map<number, number>();
    const receivedByYear = new Map<number, number>();

    for (const d of validRecords) {
      const ym = d.record.dateEarned.slice(0, 7);
      const y = Number(d.record.dateEarned.slice(0, 4));
      earnedByMonth.set(ym, (earnedByMonth.get(ym) ?? 0) + d.record.amountEarned);
      earnedByYear.set(y, (earnedByYear.get(y) ?? 0) + d.record.amountEarned);
    }

    for (const p of snapshot.payments) {
      if (p.currency !== activeCurrency || !validIds.has(p.incomeRecordId)) continue;
      const ym = p.dateReceived.slice(0, 7);
      const y = Number(p.dateReceived.slice(0, 4));
      receivedByMonth.set(ym, (receivedByMonth.get(ym) ?? 0) + p.amount);
      receivedByYear.set(y, (receivedByYear.get(y) ?? 0) + p.amount);
    }

    return { earnedByMonth, receivedByMonth, earnedByYear, receivedByYear };
  }, [snapshot.records, snapshot.payments, activeCurrency]);

  const annualTarget = useMemo(
    () =>
      snapshot.targets.find(
        (t) =>
          t.periodType === 'annual' &&
          t.year === selectedYear &&
          t.currency === activeCurrency,
      ) ?? null,
    [snapshot.targets, selectedYear, activeCurrency],
  );

  const annualEarned = actuals.earnedByYear.get(selectedYear) ?? 0;
  const annualReceived = actuals.receivedByYear.get(selectedYear) ?? 0;
  const annualActual = annualTarget
    ? annualTarget.measurement === 'earned'
      ? annualEarned
      : annualReceived
    : annualReceived;
  const annualPct = annualTarget
    ? Math.min(100, Math.round((annualActual / Math.max(1, annualTarget.targetAmount)) * 100))
    : 0;
  const annualRemaining = annualTarget
    ? Math.max(0, annualTarget.targetAmount - annualActual)
    : 0;

  const monthlyRows = useMemo(() => {
    return MONTH_NAMES.map((name, idx) => {
      const monthNum = idx + 1;
      const ym = `${selectedYear}-${String(monthNum).padStart(2, '0')}`;
      const target =
        snapshot.targets.find(
          (t) =>
            t.periodType === 'monthly' &&
            t.year === selectedYear &&
            t.month === monthNum &&
            t.currency === activeCurrency,
        ) ?? null;
      const earned = actuals.earnedByMonth.get(ym) ?? 0;
      const received = actuals.receivedByMonth.get(ym) ?? 0;
      const actual = target
        ? target.measurement === 'earned'
          ? earned
          : received
        : received;
      const pct = target
        ? Math.min(100, Math.round((actual / Math.max(1, target.targetAmount)) * 100))
        : 0;
      const remaining = target ? Math.max(0, target.targetAmount - actual) : 0;
      return { monthNum, name, ym, target, earned, received, actual, pct, remaining };
    });
  }, [snapshot.targets, selectedYear, activeCurrency, actuals]);

  const sumOfMonthlyTargets = monthlyRows.reduce(
    (sum, r) => sum + (r.target?.targetAmount ?? 0),
    0,
  );
  const maxChartVal = Math.max(
    1,
    ...monthlyRows.map((r) => Math.max(r.target?.targetAmount ?? 0, r.earned, r.received)),
  );

  // Target history across all years for the selected currency
  const historyRows = useMemo(() => {
    const todayYm = todayIsoDate().slice(0, 7);
    return snapshot.targets
      .filter((t) => t.currency === activeCurrency)
      .sort((a, b) => b.year - a.year || (b.month ?? 13) - (a.month ?? 13))
      .map((t) => {
        const earned =
          t.periodType === 'annual'
            ? actuals.earnedByYear.get(t.year) ?? 0
            : actuals.earnedByMonth.get(`${t.year}-${String(t.month ?? 1).padStart(2, '0')}`) ?? 0;
        const received =
          t.periodType === 'annual'
            ? actuals.receivedByYear.get(t.year) ?? 0
            : actuals.receivedByMonth.get(`${t.year}-${String(t.month ?? 1).padStart(2, '0')}`) ??
              0;
        const actual = t.measurement === 'earned' ? earned : received;
        const pct = Math.round((actual / Math.max(1, t.targetAmount)) * 100);
        const periodKey =
          t.periodType === 'annual'
            ? `${t.year}-12`
            : `${t.year}-${String(t.month ?? 1).padStart(2, '0')}`;
        const isPast = periodKey < todayYm;
        const outcome =
          actual >= t.targetAmount
            ? 'met'
            : isPast
              ? 'missed'
              : 'active';
        return { target: t, earned, received, actual, pct, outcome };
      });
  }, [snapshot.targets, activeCurrency, actuals]);

  const handleSaveTarget = async (e: FormEvent) => {
    e.preventDefault();
    const parsedAmount = Number(amountInput);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setFormError('Enter a target amount greater than zero.');
      return;
    }

    setBusy(true);
    setFormError(null);
    try {
      await incomeRepository.upsertTarget({
        periodType,
        year: yearInput,
        month: periodType === 'annual' ? null : monthInput,
        targetAmount: parsedAmount,
        currency: currencyInput,
        measurement: measurementInput,
        linkedGoalId: linkedGoalId || null,
        notes: notesInput,
      });
      if (currencyInput !== activeCurrency) setActiveCurrency(currencyInput);
      if (yearInput !== selectedYear) setSelectedYear(yearInput);
      setModalOpen(false);
      await refresh();
    } catch {
      setFormError('Could not save this income target. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    setBusy(true);
    try {
      await incomeRepository.deleteTarget(pendingDelete.id);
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
              <Target className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h1 className="text-balance text-2xl font-semibold tracking-tight text-text-primary sm:text-3xl">
                Income Targets
              </h1>
              <p className="text-pretty max-w-[65ch] text-sm leading-relaxed text-text-secondary sm:text-base">
                Set monthly and annual targets measured against either income earned or actual cash
                received, and optionally link them to Annual Goals.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
            <select
              aria-label="Target year"
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              className="min-h-11 rounded-xl border border-border-strong bg-subtle px-3 text-base font-semibold text-text-primary sm:text-sm"
            >
              {yearOptions.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>

            <select
              aria-label="Target currency"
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
              onClick={() => openNewModal('monthly', new Date().getMonth() + 1)}
              className="pressable inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink hover:bg-accent-hover"
            >
              <Plus className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
              Set target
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

      {/* Annual Target Card */}
      <section aria-labelledby="annual-target-heading" className="card-surface flex flex-col gap-4 rounded-3xl p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 id="annual-target-heading" className="text-lg font-semibold text-text-primary">
              {selectedYear} Annual target ({activeCurrency})
            </h2>
            <p className="text-xs text-text-secondary">
              {annualTarget
                ? `Measured on income ${annualTarget.measurement} · Independent of monthly targets`
                : 'No annual target set for this year and currency yet.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {annualTarget ? (
              <>
                <button
                  type="button"
                  onClick={() => openEditModal(annualTarget)}
                  className="pressable inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-border-strong bg-subtle px-3 text-xs font-semibold text-text-primary hover:bg-accent-soft"
                >
                  <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => setPendingDelete(annualTarget)}
                  aria-label="Delete annual target"
                  className="pressable inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl text-text-secondary hover:bg-danger-bg hover:text-danger-text"
                >
                  <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => openNewModal('annual', null)}
                className="pressable inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-accent px-3.5 text-xs font-semibold text-accent-ink hover:bg-accent-hover"
              >
                <Plus className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                Set {selectedYear} annual target
              </button>
            )}
          </div>
        </div>

        <div className="tabular-nums grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl bg-subtle p-3.5">
            <p className="text-[11px] text-text-muted">Annual target</p>
            <p className="mt-0.5 text-base font-semibold text-text-primary">
              {annualTarget ? formatMoney(annualTarget.targetAmount, activeCurrency) : 'Not set'}
            </p>
          </div>
          <div className="rounded-2xl bg-subtle p-3.5">
            <p className="text-[11px] text-text-muted">YTD earned</p>
            <p className="mt-0.5 text-base font-semibold text-text-primary">
              {formatMoney(annualEarned, activeCurrency)}
            </p>
          </div>
          <div className="rounded-2xl bg-subtle p-3.5">
            <p className="text-[11px] text-text-muted">YTD received</p>
            <p className="mt-0.5 text-base font-semibold text-success-text">
              {formatMoney(annualReceived, activeCurrency)}
            </p>
          </div>
          <div className="rounded-2xl bg-subtle p-3.5">
            <p className="text-[11px] text-text-muted">Sum of monthly targets</p>
            <p className="mt-0.5 text-base font-semibold text-text-secondary">
              {formatMoney(sumOfMonthlyTargets, activeCurrency)}
            </p>
          </div>
        </div>

        {annualTarget ? (
          <div className="flex flex-col gap-2">
            <div
              className="h-3 overflow-hidden rounded-full bg-subtle"
              role="progressbar"
              aria-valuenow={annualPct}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Annual income target progress"
            >
              <div
                className="h-full rounded-full bg-accent transition-[width] duration-300 ease-[var(--ease-out)] motion-reduce:transition-none"
                style={{ width: `${annualPct > 0 ? Math.max(3, annualPct) : 0}%` }}
              />
            </div>
            <div className="tabular-nums flex flex-wrap items-center justify-between gap-2 text-xs text-text-secondary">
              <span>
                <strong className="text-accent-text">{annualPct}%</strong> achieved (
                {formatMoney(annualActual, activeCurrency)} {annualTarget.measurement})
              </span>
              <span>{formatMoney(annualRemaining, activeCurrency)} remaining</span>
            </div>

            {annualTarget.linkedGoalId && goalById.get(annualTarget.linkedGoalId) ? (
              <Link
                to={`/goals/${encodeURIComponent(annualTarget.linkedGoalId)}`}
                className="pressable mt-1 inline-flex w-fit items-center gap-1.5 rounded-xl bg-accent-soft px-3 py-1.5 text-xs font-semibold text-accent-text hover:underline"
              >
                <span>Linked goal: {goalById.get(annualTarget.linkedGoalId)}</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            ) : null}
          </div>
        ) : null}
      </section>

      {/* Monthly Performance Comparison Chart */}
      <section aria-labelledby="monthly-chart-heading" className="card-surface flex flex-col gap-4 rounded-3xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 id="monthly-chart-heading" className="text-base font-semibold text-text-primary">
              {selectedYear} monthly performance ({activeCurrency})
            </h2>
            <p className="text-xs text-text-secondary">
              Comparing each month&apos;s target against earned and received income.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium text-text-secondary">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-border-strong" aria-hidden="true" />
              Target
            </span>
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

        <div className="flex items-end gap-2 overflow-x-auto pt-3 pb-1">
          {monthlyRows.map((row) => {
            const targetH =
              row.target && row.target.targetAmount > 0
                ? Math.max(6, (row.target.targetAmount / maxChartVal) * 100)
                : 0;
            const earnedH = row.earned > 0 ? Math.max(6, (row.earned / maxChartVal) * 100) : 0;
            const receivedH = row.received > 0 ? Math.max(6, (row.received / maxChartVal) * 100) : 0;
            return (
              <div key={row.ym} className="flex min-w-10 flex-1 flex-col items-center gap-1.5">
                <div className="flex h-36 w-full items-end justify-center gap-0.5">
                  <div
                    title={`Target: ${row.target ? formatMoney(row.target.targetAmount, activeCurrency) : 'None'}`}
                    className="w-2 rounded-t bg-border-strong"
                    style={{ height: `${targetH}%` }}
                  />
                  <div
                    title={`Earned: ${formatMoney(row.earned, activeCurrency)}`}
                    className="w-2 rounded-t bg-accent"
                    style={{ height: `${earnedH}%` }}
                  />
                  <div
                    title={`Received: ${formatMoney(row.received, activeCurrency)}`}
                    className="w-2 rounded-t bg-success-text"
                    style={{ height: `${receivedH}%` }}
                  />
                </div>
                <span className="text-[10px] font-medium text-text-muted">{row.name.slice(0, 3)}</span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Monthly Targets Grid */}
      <section aria-labelledby="monthly-targets-heading" className="flex flex-col gap-3">
        <h2 id="monthly-targets-heading" className="px-1 text-base font-semibold text-text-primary">
          Monthly targets — {selectedYear}
        </h2>

        {loading ? (
          <div className="card-surface rounded-3xl p-6 text-sm text-text-secondary">
            Loading targets…
          </div>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {monthlyRows.map((row) => (
              <li
                key={row.ym}
                className="card-surface flex flex-col justify-between gap-3 rounded-2xl p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-text-primary">{row.name}</h3>
                    <p className="text-[11px] text-text-muted">
                      {row.target
                        ? `Measured on ${row.target.measurement}`
                        : 'No target set'}
                    </p>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        row.target
                          ? openEditModal(row.target)
                          : openNewModal('monthly', row.monthNum)
                      }
                      aria-label={row.target ? `Edit ${row.name} target` : `Set ${row.name} target`}
                      className="pressable inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg bg-subtle px-2 text-xs font-semibold text-accent-text hover:bg-accent-soft"
                    >
                      {row.target ? (
                        <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                      ) : (
                        <>
                          <Plus className="h-3 w-3" strokeWidth={2} aria-hidden="true" />
                          Set
                        </>
                      )}
                    </button>
                    {row.target ? (
                      <button
                        type="button"
                        onClick={() => setPendingDelete(row.target)}
                        aria-label={`Delete ${row.name} target`}
                        className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-danger-bg hover:text-danger-text"
                      >
                        <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                      </button>
                    ) : null}
                  </div>
                </div>

                <div className="tabular-nums flex flex-col gap-1 text-xs">
                  <div className="flex justify-between gap-2">
                    <span className="text-text-muted">Target</span>
                    <span className="font-semibold text-text-primary">
                      {row.target ? formatMoney(row.target.targetAmount, activeCurrency) : '—'}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-text-muted">Earned</span>
                    <span className="text-text-primary">{formatMoney(row.earned, activeCurrency)}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-text-muted">Received</span>
                    <span className="font-medium text-success-text">
                      {formatMoney(row.received, activeCurrency)}
                    </span>
                  </div>
                </div>

                {row.target ? (
                  <div className="flex flex-col gap-1">
                    <div
                      className="h-2 overflow-hidden rounded-full bg-subtle"
                      role="progressbar"
                      aria-valuenow={row.pct}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label={`${row.name} target completion`}
                    >
                      <div
                        className={`h-full rounded-full transition-[width] duration-300 ease-[var(--ease-out)] motion-reduce:transition-none ${
                          row.pct >= 100 ? 'bg-success-text' : 'bg-accent'
                        }`}
                        style={{ width: `${row.pct > 0 ? Math.max(4, row.pct) : 0}%` }}
                      />
                    </div>
                    <div className="tabular-nums flex justify-between text-[11px] text-text-secondary">
                      <span>{row.pct}%</span>
                      <span>
                        {row.remaining > 0
                          ? `${formatShortMoney(row.remaining, activeCurrency)} left`
                          : 'Target met'}
                      </span>
                    </div>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Target History */}
      {historyRows.length > 0 ? (
        <section aria-labelledby="target-history-heading" className="card-surface overflow-hidden rounded-3xl">
          <div className="border-b border-border-subtle px-5 py-4 sm:px-6">
            <h2 id="target-history-heading" className="text-base font-semibold text-text-primary">
              Target history ({activeCurrency})
            </h2>
            <p className="text-xs text-text-secondary">
              Review planned targets vs. actual earned and received outcomes.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-start text-sm">
              <thead>
                <tr className="border-b border-border-subtle bg-subtle/60 text-xs font-semibold text-text-secondary">
                  <th className="px-5 py-3 text-start">Period</th>
                  <th className="px-4 py-3 text-start">Measurement</th>
                  <th className="px-4 py-3 text-end">Target</th>
                  <th className="px-4 py-3 text-end">Earned</th>
                  <th className="px-4 py-3 text-end">Received</th>
                  <th className="px-4 py-3 text-end">Progress</th>
                  <th className="px-5 py-3 text-end">Outcome</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {historyRows.map(({ target: t, earned, received, pct, outcome }) => (
                  <tr key={t.id}>
                    <td className="whitespace-nowrap px-5 py-3 font-medium text-text-primary">
                      {t.periodType === 'annual'
                        ? `${t.year} (Annual)`
                        : `${MONTH_NAMES[(t.month ?? 1) - 1]} ${t.year}`}
                    </td>
                    <td className="px-4 py-3 capitalize text-text-secondary">{t.measurement}</td>
                    <td className="tabular-nums whitespace-nowrap px-4 py-3 text-end font-semibold text-text-primary">
                      {formatMoney(t.targetAmount, t.currency)}
                    </td>
                    <td className="tabular-nums whitespace-nowrap px-4 py-3 text-end text-text-secondary">
                      {formatMoney(earned, t.currency)}
                    </td>
                    <td className="tabular-nums whitespace-nowrap px-4 py-3 text-end text-success-text">
                      {formatMoney(received, t.currency)}
                    </td>
                    <td className="tabular-nums whitespace-nowrap px-4 py-3 text-end font-semibold text-text-primary">
                      {pct}%
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-end">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          outcome === 'met'
                            ? 'bg-success-bg text-success-text'
                            : outcome === 'missed'
                              ? 'bg-warning-bg text-warning-text'
                              : 'bg-accent-soft text-accent-text'
                        }`}
                      >
                        {outcome === 'met'
                          ? 'Target met'
                          : outcome === 'missed'
                            ? 'Below target'
                            : 'In progress'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {/* Target Upsert Modal */}
      <ModalShell
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingTarget ? 'Edit income target' : 'Set income target'}
        description="Targets are saved per period and currency without duplicating goals."
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={(e) => void handleSaveTarget(e)} className="flex flex-col gap-4">
          {formError ? (
            <p
              role="alert"
              className="rounded-xl bg-danger-bg px-3.5 py-2.5 text-sm font-medium text-danger-text"
            >
              {formError}
            </p>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="tgt-period" className="text-xs font-semibold text-text-secondary">
                Period type
              </label>
              <select
                id="tgt-period"
                value={periodType}
                onChange={(e) => setPeriodType(e.target.value as TargetPeriodType)}
                className="min-h-11 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary sm:text-sm"
              >
                <option value="monthly">Monthly</option>
                <option value="annual">Annual</option>
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="tgt-year" className="text-xs font-semibold text-text-secondary">
                Year
              </label>
              <input
                id="tgt-year"
                type="number"
                min={2020}
                max={2100}
                value={yearInput}
                onChange={(e) => setYearInput(Number(e.target.value))}
                className="tabular-nums min-h-11 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary sm:text-sm"
                required
              />
            </div>
          </div>

          {periodType === 'monthly' ? (
            <div className="flex flex-col gap-1.5">
              <label htmlFor="tgt-month" className="text-xs font-semibold text-text-secondary">
                Month
              </label>
              <select
                id="tgt-month"
                value={monthInput}
                onChange={(e) => setMonthInput(Number(e.target.value))}
                className="min-h-11 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary sm:text-sm"
              >
                {MONTH_NAMES.map((name, idx) => (
                  <option key={name} value={idx + 1}>
                    {name}
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <label htmlFor="tgt-amount" className="text-xs font-semibold text-text-secondary">
                Target amount <span className="text-danger-text">*</span>
              </label>
              <input
                id="tgt-amount"
                type="number"
                inputMode="decimal"
                min="0"
                step="0.01"
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                placeholder="0.00"
                className="tabular-nums min-h-11 rounded-xl border border-border-strong bg-surface px-3.5 text-base text-text-primary sm:text-sm"
                required
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="tgt-currency" className="text-xs font-semibold text-text-secondary">
                Currency
              </label>
              <select
                id="tgt-currency"
                value={currencyInput}
                onChange={(e) => setCurrencyInput(e.target.value as CurrencyCode)}
                className="min-h-11 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary sm:text-sm"
              >
                {SUPPORTED_CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.symbol} {c.code}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <fieldset className="flex flex-col gap-2">
            <legend className="text-xs font-semibold text-text-secondary">
              Measure target using
            </legend>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  {
                    id: 'received',
                    label: 'Income received',
                    desc: 'Actual cash settled',
                  },
                  {
                    id: 'earned',
                    label: 'Income earned',
                    desc: 'Work invoiced/completed',
                  },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setMeasurementInput(opt.id)}
                  aria-pressed={measurementInput === opt.id}
                  className={`pressable flex cursor-pointer flex-col items-start rounded-xl border p-3 text-start ${
                    measurementInput === opt.id
                      ? 'border-accent bg-accent-soft text-accent-text'
                      : 'border-border-subtle bg-subtle text-text-secondary hover:text-text-primary'
                  }`}
                >
                  <span className="text-xs font-semibold">{opt.label}</span>
                  <span className="text-[11px] opacity-80">{opt.desc}</span>
                </button>
              ))}
            </div>
          </fieldset>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="tgt-goal" className="text-xs font-semibold text-text-secondary">
              Link to Annual Goal (optional)
            </label>
            <select
              id="tgt-goal"
              value={linkedGoalId}
              onChange={(e) => setLinkedGoalId(e.target.value)}
              className="min-h-11 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary sm:text-sm"
            >
              <option value="">None</option>
              {crossLinks.goals.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.title}
                  {g.subtitle ? ` (${g.subtitle})` : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="tgt-notes" className="text-xs font-semibold text-text-secondary">
              Notes
            </label>
            <textarea
              id="tgt-notes"
              rows={2}
              value={notesInput}
              onChange={(e) => setNotesInput(e.target.value)}
              placeholder="Optional milestones or strategy…"
              className="rounded-xl border border-border-strong bg-surface px-3.5 py-2.5 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
            />
          </div>

          <div className="flex flex-wrap justify-end gap-2.5 border-t border-border-subtle pt-4">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              disabled={busy}
              className="pressable min-h-10 cursor-pointer rounded-xl border border-border-strong bg-subtle px-4 text-sm font-medium text-text-primary hover:bg-accent-soft"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="pressable min-h-10 cursor-pointer rounded-xl bg-accent px-5 text-sm font-semibold text-accent-ink hover:bg-accent-hover disabled:opacity-60"
            >
              {busy ? 'Saving…' : 'Save target'}
            </button>
          </div>
        </form>
      </ModalShell>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onClose={() => setPendingDelete(null)}
        onConfirm={() => void handleConfirmDelete()}
        title="Delete income target?"
        description={
          pendingDelete
            ? `Remove the ${pendingDelete.currency} target for ${
                pendingDelete.periodType === 'annual'
                  ? pendingDelete.year
                  : `${MONTH_NAMES[(pendingDelete.month ?? 1) - 1]} ${pendingDelete.year}`
              }? Your income records will not be affected.`
            : ''
        }
        confirmLabel="Delete target"
        busy={busy}
      />
    </div>
  );
}