import type {
  CurrencyCode,
  IncomePayment,
  IncomeRecord,
  IncomeSource,
  IncomeTarget,
  PaymentStatus,
} from './types';

export interface DerivedIncomeRecord {
  record: IncomeRecord;
  payments: IncomePayment[];
  amountReceived: number;
  outstandingBalance: number;
  status: PaymentStatus;
}

export function todayIsoDate(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function deriveIncomeRecord(
  record: IncomeRecord,
  allPayments: IncomePayment[],
  todayIso: string = todayIsoDate(),
): DerivedIncomeRecord {
  const payments = allPayments
    .filter((p) => p.incomeRecordId === record.id)
    .sort((a, b) => b.dateReceived.localeCompare(a.dateReceived));

  if (record.cancelled) {
    return {
      record,
      payments,
      amountReceived: 0,
      outstandingBalance: 0,
      status: 'cancelled',
    };
  }

  const totalPaid = payments.reduce((sum, p) => sum + p.amount, 0);
  const amountReceived = Math.min(record.amountEarned, Math.max(0, totalPaid));
  const outstandingBalance = Math.max(0, record.amountEarned - totalPaid);

  let status: PaymentStatus;
  if (outstandingBalance <= 0 && record.amountEarned > 0) {
    status = 'received';
  } else if (
    record.expectedPaymentDate &&
    record.expectedPaymentDate < todayIso &&
    outstandingBalance > 0
  ) {
    status = 'overdue';
  } else if (totalPaid > 0 && outstandingBalance > 0) {
    status = 'partial';
  } else {
    status = 'expected';
  }

  return {
    record,
    payments,
    amountReceived,
    outstandingBalance,
    status,
  };
}

export interface PeriodRange {
  startDate: string; // YYYY-MM-DD inclusive
  endDate: string; // YYYY-MM-DD inclusive
  label: string;
}

export function getPeriodRange(
  mode: 'week' | 'month' | 'quarter' | 'year' | 'custom',
  reference: Date = new Date(),
  customStart?: string,
  customEnd?: string,
): PeriodRange {
  const year = reference.getFullYear();
  const month = reference.getMonth();

  const fmt = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  if (mode === 'custom' && customStart && customEnd) {
    const start = customStart <= customEnd ? customStart : customEnd;
    const end = customStart <= customEnd ? customEnd : customStart;
    return { startDate: start, endDate: end, label: `${start} to ${end}` };
  }

  if (mode === 'week') {
    const d = new Date(year, month, reference.getDate());
    const diff = d.getDay() === 0 ? -6 : 1 - d.getDay();
    d.setDate(d.getDate() + diff);
    const end = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 6);
    return { startDate: fmt(d), endDate: fmt(end), label: 'This week' };
  }

  if (mode === 'quarter') {
    const q = Math.floor(month / 3);
    const start = new Date(year, q * 3, 1);
    const end = new Date(year, q * 3 + 3, 0);
    return { startDate: fmt(start), endDate: fmt(end), label: `Q${q + 1} ${year}` };
  }

  if (mode === 'year') {
    return {
      startDate: `${year}-01-01`,
      endDate: `${year}-12-31`,
      label: `${year}`,
    };
  }

  const start = new Date(year, month, 1);
  const end = new Date(year, month + 1, 0);
  const monthLabel = new Intl.DateTimeFormat(undefined, {
    month: 'long',
    year: 'numeric',
  }).format(start);
  return { startDate: fmt(start), endDate: fmt(end), label: monthLabel };
}

export interface CurrencyTotals {
  currency: CurrencyCode;
  earned: number;
  received: number;
  outstanding: number;
}

export interface IncomeDashboardSummary {
  currency: CurrencyCode;
  availableCurrencies: CurrencyCode[];
  earned: number;
  received: number;
  outstanding: number;
  activeTarget: IncomeTarget | null;
  targetProgressPct: number;
  targetRemaining: number;
  targetActual: number;
  bySource: Array<{
    sourceId: string | null;
    sourceName: string;
    earned: number;
    received: number;
    count: number;
  }>;
  timeSeries: Array<{
    bucketKey: string;
    label: string;
    earned: number;
    received: number;
  }>;
  recentRecords: DerivedIncomeRecord[];
  outstandingRecords: DerivedIncomeRecord[];
}

/**
 * Pure aggregation engine strictly isolating each currency (never mixes NGN + USD).
 * Cancelled records are excluded from earned, received, and outstanding totals.
 */
export function computeIncomeDashboardSummary(
  records: IncomeRecord[],
  payments: IncomePayment[],
  sources: IncomeSource[],
  targets: IncomeTarget[],
  range: PeriodRange,
  activeCurrency: CurrencyCode = 'NGN',
  mode: 'week' | 'month' | 'quarter' | 'year' | 'custom' = 'month',
): IncomeDashboardSummary {
  const today = todayIsoDate();
  const sourceById = new Map(sources.map((s) => [s.id, s.name]));

  const currencySet = new Set<CurrencyCode>([activeCurrency]);
  for (const r of records) currencySet.add(r.currency);
  const availableCurrencies = Array.from(currencySet);

  const derivedAll = records
    .map((r) => deriveIncomeRecord(r, payments, today))
    .filter((d) => d.status !== 'cancelled' && d.record.currency === activeCurrency);

  // Earned in range by dateEarned; Received in range by actual payment dateReceived.
  const earnedRecordsInRange = derivedAll.filter(
    (d) => d.record.dateEarned >= range.startDate && d.record.dateEarned <= range.endDate,
  );
  const earned = earnedRecordsInRange.reduce((sum, d) => sum + d.record.amountEarned, 0);

  const validRecordIds = new Set(derivedAll.map((d) => d.record.id));
  const paymentsInRange = payments.filter(
    (p) =>
      p.currency === activeCurrency &&
      validRecordIds.has(p.incomeRecordId) &&
      p.dateReceived >= range.startDate &&
      p.dateReceived <= range.endDate,
  );
  const received = paymentsInRange.reduce((sum, p) => sum + p.amount, 0);

  // Outstanding balances across all non-cancelled records in this currency.
  const outstandingRecords = derivedAll
    .filter((d) => d.outstandingBalance > 0)
    .sort((a, b) => {
      if (a.status === 'overdue' && b.status !== 'overdue') return -1;
      if (b.status === 'overdue' && a.status !== 'overdue') return 1;
      return (a.record.expectedPaymentDate ?? '9999-99-99').localeCompare(
        b.record.expectedPaymentDate ?? '9999-99-99',
      );
    });
  const outstanding = outstandingRecords.reduce((sum, d) => sum + d.outstandingBalance, 0);

  // Match active target for the selected period & currency
  const refYear = Number(range.startDate.slice(0, 4));
  const refMonth = Number(range.startDate.slice(5, 7));
  const activeTarget =
    mode === 'year'
      ? targets.find(
          (t) =>
            t.periodType === 'annual' &&
            t.year === refYear &&
            t.currency === activeCurrency,
        ) ?? null
      : targets.find(
          (t) =>
            t.periodType === 'monthly' &&
            t.year === refYear &&
            t.month === refMonth &&
            t.currency === activeCurrency,
        ) ?? null;

  const targetActual = activeTarget
    ? activeTarget.measurement === 'earned'
      ? earned
      : received
    : received;
  const targetProgressPct = activeTarget
    ? Math.min(100, Math.round((targetActual / Math.max(1, activeTarget.targetAmount)) * 100))
    : 0;
  const targetRemaining = activeTarget
    ? Math.max(0, activeTarget.targetAmount - targetActual)
    : 0;

  // Breakdown by source (earned in range)
  const sourceMap = new Map<
    string,
    { sourceId: string | null; sourceName: string; earned: number; received: number; count: number }
  >();
  for (const d of earnedRecordsInRange) {
    const key = d.record.sourceId ?? '__unassigned__';
    const name = d.record.sourceId ? sourceById.get(d.record.sourceId) ?? 'Removed source' : 'Unassigned';
    const prev = sourceMap.get(key) ?? {
      sourceId: d.record.sourceId,
      sourceName: name,
      earned: 0,
      received: 0,
      count: 0,
    };
    prev.earned += d.record.amountEarned;
    prev.received += d.amountReceived;
    prev.count += 1;
    sourceMap.set(key, prev);
  }
  const bySource = Array.from(sourceMap.values()).sort((a, b) => b.earned - a.earned);

  // Time series buckets (monthly across year/quarter, daily for week/month/custom)
  const bucketMap = new Map<string, { bucketKey: string; label: string; earned: number; received: number }>();
  const recordById = new Map(derivedAll.map((d) => [d.record.id, d.record]));

  const toBucket = (isoDate: string): { key: string; label: string } => {
    if (mode === 'year' || mode === 'quarter') {
      const key = isoDate.slice(0, 7);
      const [y, m] = key.split('-').map(Number);
      const label = new Intl.DateTimeFormat(undefined, { month: 'short' }).format(
        new Date(y, (m || 1) - 1, 1),
      );
      return { key, label };
    }
    const [y, m, day] = isoDate.split('-').map(Number);
    const label = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(
      new Date(y, (m || 1) - 1, day || 1),
    );
    return { key: isoDate, label };
  };

  for (const d of earnedRecordsInRange) {
    const { key, label } = toBucket(d.record.dateEarned);
    const entry = bucketMap.get(key) ?? { bucketKey: key, label, earned: 0, received: 0 };
    entry.earned += d.record.amountEarned;
    bucketMap.set(key, entry);
  }

  for (const p of paymentsInRange) {
    if (!recordById.has(p.incomeRecordId)) continue;
    const { key, label } = toBucket(p.dateReceived);
    const entry = bucketMap.get(key) ?? { bucketKey: key, label, earned: 0, received: 0 };
    entry.received += p.amount;
    bucketMap.set(key, entry);
  }

  const timeSeries = Array.from(bucketMap.values()).sort((a, b) =>
    a.bucketKey.localeCompare(b.bucketKey),
  );

  const recentRecords = [...derivedAll]
    .sort((a, b) => b.record.dateEarned.localeCompare(a.record.dateEarned))
    .slice(0, 5);

  return {
    currency: activeCurrency,
    availableCurrencies,
    earned,
    received,
    outstanding,
    activeTarget,
    targetProgressPct,
    targetRemaining,
    targetActual,
    bySource,
    timeSeries,
    recentRecords,
    outstandingRecords: outstandingRecords.slice(0, 6),
  };
}
