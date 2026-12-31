import { useEffect, useState, type FormEvent } from 'react';
import { ModalShell } from '@/modules/content/components/ModalShell';
import { PAYMENT_METHODS } from '../constants';
import { todayIsoDate, type DerivedIncomeRecord } from '../calculations';
import { formatMoney } from '../currency';
import type { IncomePayment } from '../types';

interface RecordPaymentModalProps {
  open: boolean;
  onClose: () => void;
  /** Required when recording a new payment or editing an existing one. */
  derived: DerivedIncomeRecord | null;
  /** When provided, edits this payment instead of inserting a new one. */
  editingPayment?: IncomePayment | null;
  onAddPayment: (input: {
    incomeRecordId: string;
    amount: number;
    dateReceived: string;
    paymentMethod: string;
    notes: string;
  }) => Promise<void>;
  onUpdatePayment: (
    id: string,
    updates: { amount: number; dateReceived: string; paymentMethod: string; notes: string },
  ) => Promise<void>;
}

export function RecordPaymentModal({
  open,
  onClose,
  derived,
  editingPayment = null,
  onAddPayment,
  onUpdatePayment,
}: RecordPaymentModalProps) {
  const isEdit = Boolean(editingPayment);
  const [amount, setAmount] = useState('');
  const [dateReceived, setDateReceived] = useState(todayIsoDate());
  const [paymentMethod, setPaymentMethod] = useState('Bank transfer');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const maxAllowed = derived
    ? isEdit && editingPayment
      ? derived.outstandingBalance + editingPayment.amount
      : derived.outstandingBalance
    : 0;

  useEffect(() => {
    if (!open || !derived) return;
    setError(null);
    if (editingPayment) {
      setAmount(String(editingPayment.amount));
      setDateReceived(editingPayment.dateReceived);
      setPaymentMethod(editingPayment.paymentMethod || 'Bank transfer');
      setNotes(editingPayment.notes);
    } else {
      setAmount(derived.outstandingBalance > 0 ? String(derived.outstandingBalance) : '');
      setDateReceived(todayIsoDate());
      setPaymentMethod(derived.record.paymentMethod || 'Bank transfer');
      setNotes('');
    }
  }, [open, derived, editingPayment]);

  if (!derived) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const parsed = Number(amount);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setError('Enter a payment amount greater than zero.');
      return;
    }
    if (parsed > maxAllowed + 0.001) {
      setError(
        `Amount exceeds remaining balance (${formatMoney(maxAllowed, derived.record.currency)}).`,
      );
      return;
    }
    if (!dateReceived) {
      setError('Select the date this payment was received.');
      return;
    }

    setBusy(true);
    setError(null);
    try {
      if (editingPayment) {
        await onUpdatePayment(editingPayment.id, {
          amount: parsed,
          dateReceived,
          paymentMethod,
          notes,
        });
      } else {
        await onAddPayment({
          incomeRecordId: derived.record.id,
          amount: parsed,
          dateReceived,
          paymentMethod,
          notes,
        });
      }
      onClose();
    } catch {
      setError('Could not save this payment. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title={isEdit ? 'Edit payment' : 'Record payment received'}
      description={derived.record.title}
      maxWidthClass="max-w-lg"
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-4">
        <div className="tabular-nums grid grid-cols-3 gap-2 rounded-2xl bg-subtle p-3.5 text-center text-xs">
          <div>
            <p className="text-text-muted">Earned</p>
            <p className="mt-0.5 font-semibold text-text-primary">
              {formatMoney(derived.record.amountEarned, derived.record.currency)}
            </p>
          </div>
          <div>
            <p className="text-text-muted">Received</p>
            <p className="mt-0.5 font-semibold text-success-text">
              {formatMoney(derived.amountReceived, derived.record.currency)}
            </p>
          </div>
          <div>
            <p className="text-text-muted">Remaining</p>
            <p className="mt-0.5 font-semibold text-warning-text">
              {formatMoney(derived.outstandingBalance, derived.record.currency)}
            </p>
          </div>
        </div>

        {error ? (
          <p
            role="alert"
            className="rounded-xl bg-danger-bg px-3.5 py-2.5 text-sm font-medium text-danger-text"
          >
            {error}
          </p>
        ) : null}

        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="pay-amount" className="text-xs font-semibold text-text-secondary">
              Amount ({derived.record.currency}) <span className="text-danger-text">*</span>
            </label>
            {maxAllowed > 0 ? (
              <button
                type="button"
                onClick={() => setAmount(String(maxAllowed))}
                className="cursor-pointer text-[11px] font-semibold text-accent-text hover:underline"
              >
                Use remaining ({formatMoney(maxAllowed, derived.record.currency)})
              </button>
            ) : null}
          </div>
          <input
            id="pay-amount"
            type="number"
            inputMode="decimal"
            min="0"
            step="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="0.00"
            className="tabular-nums min-h-11 rounded-xl border border-border-strong bg-surface px-3.5 text-base text-text-primary sm:text-sm"
            required
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="pay-date" className="text-xs font-semibold text-text-secondary">
              Date received <span className="text-danger-text">*</span>
            </label>
            <input
              id="pay-date"
              type="date"
              value={dateReceived}
              onChange={(e) => setDateReceived(e.target.value)}
              className="min-h-11 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary sm:text-sm"
              required
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="pay-method" className="text-xs font-semibold text-text-secondary">
              Payment method
            </label>
            <select
              id="pay-method"
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              className="min-h-11 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary sm:text-sm"
            >
              {PAYMENT_METHODS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="pay-notes" className="text-xs font-semibold text-text-secondary">
            Notes
          </label>
          <textarea
            id="pay-notes"
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g., First milestone deposit, bank transfer ref…"
            className="rounded-xl border border-border-strong bg-surface px-3.5 py-2.5 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
          />
        </div>

        <div className="flex flex-wrap justify-end gap-2.5 border-t border-border-subtle pt-4">
          <button
            type="button"
            onClick={onClose}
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
            {busy ? 'Saving…' : isEdit ? 'Save payment' : 'Record payment'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}