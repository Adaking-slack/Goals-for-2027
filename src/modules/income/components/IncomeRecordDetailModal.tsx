import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Archive,
  ArchiveRestore,
  Ban,
  Copy,
  ExternalLink,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { ConfirmDialog } from '@/modules/content/components/ConfirmDialog';
import { ModalShell } from '@/modules/content/components/ModalShell';
import { PAYMENT_STATUS_LABELS } from '../constants';
import type { DerivedIncomeRecord } from '../calculations';
import { formatMoney } from '../currency';
import type { IncomeCrossLinks } from '../repository';
import type { IncomePayment } from '../types';
import { STATUS_BADGE_CLASS } from './statusStyles';

interface IncomeRecordDetailModalProps {
  open: boolean;
  onClose: () => void;
  derived: DerivedIncomeRecord | null;
  sourceName: string;
  categoryName: string;
  crossLinks: IncomeCrossLinks;
  onEdit: (derived: DerivedIncomeRecord) => void;
  onDuplicate: (id: string) => Promise<void>;
  onToggleCancel: (id: string, cancelled: boolean) => Promise<void>;
  onToggleArchive: (id: string, archived: boolean) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onAddPayment: (derived: DerivedIncomeRecord) => void;
  onEditPayment: (derived: DerivedIncomeRecord, payment: IncomePayment) => void;
  onDeletePayment: (paymentId: string) => Promise<void>;
}

export function IncomeRecordDetailModal({
  open,
  onClose,
  derived,
  sourceName,
  categoryName,
  crossLinks,
  onEdit,
  onDuplicate,
  onToggleCancel,
  onToggleArchive,
  onDelete,
  onAddPayment,
  onEditPayment,
  onDeletePayment,
}: IncomeRecordDetailModalProps) {
  const [confirmDeleteRecord, setConfirmDeleteRecord] = useState(false);
  const [pendingDeletePayment, setPendingDeletePayment] = useState<IncomePayment | null>(null);
  const [busy, setBusy] = useState(false);

  if (!derived) return null;

  const { record, payments, amountReceived, outstandingBalance, status } = derived;
  const progressPct =
    record.amountEarned > 0
      ? Math.min(100, Math.round((amountReceived / record.amountEarned) * 100))
      : 0;

  const linkedContent = record.linkedContentItemId
    ? crossLinks.contentItems.find((c) => c.id === record.linkedContentItemId)
    : undefined;
  const linkedGoal = record.linkedGoalId
    ? crossLinks.goals.find((g) => g.id === record.linkedGoalId)
    : undefined;

  const handleConfirmDeleteRecord = async () => {
    setBusy(true);
    try {
      await onDelete(record.id);
      setConfirmDeleteRecord(false);
      onClose();
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDeletePayment = async () => {
    if (!pendingDeletePayment) return;
    setBusy(true);
    try {
      await onDeletePayment(pendingDeletePayment.id);
      setPendingDeletePayment(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <ModalShell
        open={open}
        onClose={onClose}
        title={record.title}
        description={`${sourceName} · ${categoryName}`}
        maxWidthClass="max-w-2xl"
      >
        <div className="flex flex-col gap-5">
          {/* Status + Badges */}
          <div className="flex flex-wrap items-center gap-2">
            <span className={`rounded-full px-3 py-1 text-xs font-semibold ${STATUS_BADGE_CLASS[status]}`}>
              {PAYMENT_STATUS_LABELS[status]}
            </span>
            {record.archivedAt ? (
              <span className="rounded-full bg-subtle px-3 py-1 text-xs font-medium text-text-secondary">
                Archived
              </span>
            ) : null}
            <span className="rounded-full bg-subtle px-3 py-1 text-xs font-medium text-text-secondary">
              {record.currency}
            </span>
          </div>

          {/* Amounts & Progress */}
          <div className="flex flex-col gap-3 rounded-2xl bg-subtle p-4">
            <div className="tabular-nums grid grid-cols-3 gap-3">
              <div>
                <p className="text-xs text-text-muted">Earned</p>
                <p className="mt-0.5 text-lg font-semibold text-text-primary">
                  {formatMoney(record.amountEarned, record.currency)}
                </p>
              </div>
              <div>
                <p className="text-xs text-text-muted">Received</p>
                <p className="mt-0.5 text-lg font-semibold text-success-text">
                  {formatMoney(amountReceived, record.currency)}
                </p>
              </div>
              <div>
                <p className="text-xs text-text-muted">Outstanding</p>
                <p className="mt-0.5 text-lg font-semibold text-warning-text">
                  {formatMoney(outstandingBalance, record.currency)}
                </p>
              </div>
            </div>

            {status !== 'cancelled' ? (
              <div className="flex flex-col gap-1">
                <div
                  className="h-2.5 overflow-hidden rounded-full bg-surface"
                  role="progressbar"
                  aria-valuenow={progressPct}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label="Payment completion"
                >
                  <div
                    className="h-full rounded-full bg-success-text transition-[width] duration-300 ease-[var(--ease-out)] motion-reduce:transition-none"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
                <p className="tabular-nums text-right text-[11px] font-medium text-text-secondary">
                  {progressPct}% paid
                </p>
              </div>
            ) : null}
          </div>

          {/* Metadata Grid */}
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-xs text-text-muted">Date earned</dt>
              <dd className="tabular-nums font-medium text-text-primary">{record.dateEarned}</dd>
            </div>
            <div>
              <dt className="text-xs text-text-muted">Expected payment</dt>
              <dd className="tabular-nums font-medium text-text-primary">
                {record.expectedPaymentDate || '—'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-text-muted">Date settled</dt>
              <dd className="tabular-nums font-medium text-text-primary">
                {record.dateReceived || '—'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-text-muted">Payer / client</dt>
              <dd className="font-medium text-text-primary">{record.payer || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs text-text-muted">Payment method</dt>
              <dd className="font-medium text-text-primary">{record.paymentMethod || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs text-text-muted">Reference</dt>
              <dd className="truncate font-medium text-text-primary">{record.reference || '—'}</dd>
            </div>
          </dl>

          {/* Cross-Module Links */}
          {linkedContent || linkedGoal ? (
            <div className="flex flex-wrap gap-2">
              {linkedContent ? (
                <Link
                  to="/content/production"
                  onClick={onClose}
                  className="pressable inline-flex items-center gap-1.5 rounded-xl bg-accent-soft px-3 py-1.5 text-xs font-semibold text-accent-text hover:underline"
                >
                  <span>Content: {linkedContent.title}</span>
                  <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                </Link>
              ) : null}
              {linkedGoal ? (
                <Link
                  to={`/goals/${encodeURIComponent(linkedGoal.id)}`}
                  onClick={onClose}
                  className="pressable inline-flex items-center gap-1.5 rounded-xl bg-accent-soft px-3 py-1.5 text-xs font-semibold text-accent-text hover:underline"
                >
                  <span>Goal: {linkedGoal.title}</span>
                  <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                </Link>
              ) : null}
            </div>
          ) : null}

          {record.notes ? (
            <div className="rounded-2xl bg-subtle p-3.5">
              <p className="text-xs font-semibold text-text-secondary">Notes</p>
              <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-text-primary">
                {record.notes}
              </p>
            </div>
          ) : null}

          {/* Preserved Payment History */}
          <section aria-labelledby="detail-payments-heading" className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 id="detail-payments-heading" className="text-sm font-semibold text-text-primary">
                Payment history ({payments.length})
              </h3>
              {status !== 'cancelled' && outstandingBalance > 0 ? (
                <button
                  type="button"
                  onClick={() => onAddPayment(derived)}
                  className="pressable inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-accent px-3 text-xs font-semibold text-accent-ink hover:bg-accent-hover"
                >
                  <Plus className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                  Record payment
                </button>
              ) : null}
            </div>

            {payments.length === 0 ? (
              <p className="rounded-xl bg-subtle px-3.5 py-3 text-xs text-text-secondary">
                No payments recorded yet for this income entry.
              </p>
            ) : (
              <ul className="flex flex-col gap-2">
                {payments.map((p) => (
                  <li
                    key={p.id}
                    className="flex items-center justify-between gap-3 rounded-xl bg-subtle px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="tabular-nums text-sm font-semibold text-success-text">
                        {formatMoney(p.amount, p.currency)}
                      </p>
                      <p className="truncate text-xs text-text-secondary">
                        <span className="tabular-nums">{p.dateReceived}</span>
                        {p.paymentMethod ? ` · ${p.paymentMethod}` : ''}
                        {p.notes ? ` · ${p.notes}` : ''}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onEditPayment(derived, p)}
                        aria-label="Edit payment"
                        className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-surface hover:text-text-primary"
                      >
                        <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                      </button>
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
                ))}
              </ul>
            )}
          </section>

          {/* Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle pt-4">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onEdit(derived)}
                className="pressable inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-border-strong bg-subtle px-3 text-xs font-semibold text-text-primary hover:bg-accent-soft"
              >
                <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                Edit
              </button>
              <button
                type="button"
                onClick={() => void onDuplicate(record.id)}
                className="pressable inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-border-strong bg-subtle px-3 text-xs font-semibold text-text-primary hover:bg-accent-soft"
              >
                <Copy className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                Duplicate
              </button>
              <button
                type="button"
                onClick={() => void onToggleCancel(record.id, !record.cancelled)}
                className="pressable inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-border-strong bg-subtle px-3 text-xs font-semibold text-text-primary hover:bg-warning-bg hover:text-warning-text"
              >
                {record.cancelled ? (
                  <>
                    <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                    Restore active
                  </>
                ) : (
                  <>
                    <Ban className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                    Cancel
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => void onToggleArchive(record.id, !record.archivedAt)}
                className="pressable inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-border-strong bg-subtle px-3 text-xs font-semibold text-text-primary hover:bg-accent-soft"
              >
                {record.archivedAt ? (
                  <>
                    <ArchiveRestore className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                    Unarchive
                  </>
                ) : (
                  <>
                    <Archive className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                    Archive
                  </>
                )}
              </button>
            </div>

            <button
              type="button"
              onClick={() => setConfirmDeleteRecord(true)}
              className="pressable inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-danger-bg px-3 text-xs font-semibold text-danger-text hover:bg-danger-solid hover:text-white"
            >
              <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              Delete
            </button>
          </div>
        </div>
      </ModalShell>

      <ConfirmDialog
        open={confirmDeleteRecord}
        onClose={() => setConfirmDeleteRecord(false)}
        onConfirm={() => void handleConfirmDeleteRecord()}
        title="Delete income record?"
        description={`"${record.title}" and its ${payments.length} linked payment entr${payments.length === 1 ? 'y' : 'ies'} will be permanently deleted.`}
        confirmLabel="Delete record"
        busy={busy}
      />

      <ConfirmDialog
        open={Boolean(pendingDeletePayment)}
        onClose={() => setPendingDeletePayment(null)}
        onConfirm={() => void handleConfirmDeletePayment()}
        title="Delete payment entry?"
        description={
          pendingDeletePayment
            ? `Remove the ${formatMoney(pendingDeletePayment.amount, pendingDeletePayment.currency)} payment from ${pendingDeletePayment.dateReceived}? The record's remaining balance will recalculate automatically.`
            : ''
        }
        confirmLabel="Delete payment"
        busy={busy}
      />
    </>
  );
}