import { PAYMENT_STATUS_LABELS } from './constants';
import type { DerivedIncomeRecord } from './calculations';

function escapeCsvCell(value: string | number | null | undefined): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export interface CsvExportLookups {
  sourceById: Map<string, string>;
  categoryById: Map<string, string>;
  contentById?: Map<string, string>;
  goalById?: Map<string, string>;
}

/**
 * Exports derived income records to a downloadable RFC-4180 CSV file
 * honoring the user's currently active filters and date range.
 */
export function exportIncomeRecordsCsv(
  rows: DerivedIncomeRecord[],
  lookups: CsvExportLookups,
  filenamePrefix = 'lifeos-income-records',
): void {
  const headers = [
    'Title',
    'Source',
    'Category',
    'Payer / Client',
    'Currency',
    'Amount Earned',
    'Amount Received',
    'Outstanding Balance',
    'Status',
    'Date Earned',
    'Expected Payment Date',
    'Date Settled',
    'Payment Method',
    'Reference',
    'Linked Content Item',
    'Linked Annual Goal',
    'Archived',
    'Notes',
  ];

  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((d) => {
      const r = d.record;
      return [
        r.title,
        (r.sourceId && lookups.sourceById.get(r.sourceId)) || 'Unassigned',
        (r.categoryId && lookups.categoryById.get(r.categoryId)) || 'Uncategorized',
        r.payer,
        r.currency,
        r.amountEarned,
        d.amountReceived,
        d.outstandingBalance,
        PAYMENT_STATUS_LABELS[d.status],
        r.dateEarned,
        r.expectedPaymentDate ?? '',
        r.dateReceived ?? '',
        r.paymentMethod,
        r.reference,
        (r.linkedContentItemId && lookups.contentById?.get(r.linkedContentItemId)) || '',
        (r.linkedGoalId && lookups.goalById?.get(r.linkedGoalId)) || '',
        r.archivedAt ? 'Yes' : 'No',
        r.notes,
      ]
        .map(escapeCsvCell)
        .join(',');
    }),
  ];

  const blob = new Blob([lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const stamp = new Date().toISOString().slice(0, 10);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${filenamePrefix}-${stamp}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}