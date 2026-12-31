import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ModalShell } from '@/modules/content/components/ModalShell';
import { PAYMENT_METHODS, SUPPORTED_CURRENCIES } from '../constants';
import { todayIsoDate } from '../calculations';
import type {
  CreateIncomeRecordInput,
  IncomeCrossLinks,
  UpdateIncomeRecordInput,
} from '../repository';
import type {
  CurrencyCode,
  IncomeCategory,
  IncomeRecord,
  IncomeSource,
} from '../types';

interface IncomeRecordFormModalProps {
  open: boolean;
  onClose: () => void;
  record?: IncomeRecord | null;
  sources: IncomeSource[];
  categories: IncomeCategory[];
  crossLinks: IncomeCrossLinks;
  defaultCurrency: CurrencyCode;
  defaultSourceId?: string | null;
  /** When true, highlights expected payment workflow (initial payment unchecked by default). */
  expectingOnly?: boolean;
  onCreate: (input: CreateIncomeRecordInput) => Promise<void>;
  onUpdate: (id: string, input: UpdateIncomeRecordInput) => Promise<void>;
}

export function IncomeRecordFormModal({
  open,
  onClose,
  record,
  sources,
  categories,
  crossLinks,
  defaultCurrency,
  defaultSourceId = null,
  expectingOnly = false,
  onCreate,
  onUpdate,
}: IncomeRecordFormModalProps) {
  const isEdit = Boolean(record);

  const [title, setTitle] = useState('');
  const [amountEarned, setAmountEarned] = useState('');
  const [currency, setCurrency] = useState<CurrencyCode>(defaultCurrency);
  const [sourceId, setSourceId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [dateEarned, setDateEarned] = useState(todayIsoDate());
  const [expectedPaymentDate, setExpectedPaymentDate] = useState('');
  const [payer, setPayer] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('');
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');
  const [cancelled, setCancelled] = useState(false);
  const [linkedContentItemId, setLinkedContentItemId] = useState('');
  const [linkedGoalId, setLinkedGoalId] = useState('');

  // Initial payment fields (create mode only — avoids accidentally duplicating payments on edit)
  const [paymentOption, setPaymentOption] = useState<'none' | 'full' | 'partial'>('none');
  const [initialAmount, setInitialAmount] = useState('');
  const [initialDate, setInitialDate] = useState(todayIsoDate());

  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (record) {
      setTitle(record.title);
      setAmountEarned(String(record.amountEarned));
      setCurrency(record.currency);
      setSourceId(record.sourceId ?? '');
      setCategoryId(record.categoryId ?? '');
      setDateEarned(record.dateEarned);
      setExpectedPaymentDate(record.expectedPaymentDate ?? '');
      setPayer(record.payer);
      setPaymentMethod(record.paymentMethod);
      setReference(record.reference);
      setNotes(record.notes);
      setCancelled(record.cancelled);
      setLinkedContentItemId(record.linkedContentItemId ?? '');
      setLinkedGoalId(record.linkedGoalId ?? '');
      setPaymentOption('none');
      setInitialAmount('');
      setInitialDate(todayIsoDate());
    } else {
      const today = todayIsoDate();
      setTitle('');
      setAmountEarned('');
      setCurrency(defaultCurrency);
      setSourceId(defaultSourceId ?? '');
      setCategoryId('');
      setDateEarned(today);
      setExpectedPaymentDate('');
      setPayer('');
      setPaymentMethod('Bank transfer');
      setReference('');
      setNotes('');
      setCancelled(false);
      setLinkedContentItemId('');
      setLinkedGoalId('');
      setPaymentOption(expectingOnly ? 'none' : 'none');
      setInitialAmount('');
      setInitialDate(today);
    }
  }, [open, record, defaultCurrency, defaultSourceId, expectingOnly]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError('Enter a title or description for this income record.');
      return;
    }

    const parsedAmount = Number(amountEarned);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError('Enter an amount earned greater than zero.');
      return;
    }

    if (!dateEarned) {
      setError('Select the date this income was earned.');
      return;
    }

    let initialPayment: CreateIncomeRecordInput['initialPayment'] = null;
    if (!isEdit && !cancelled) {
      if (paymentOption === 'full') {
        initialPayment = {
          amount: parsedAmount,
          dateReceived: initialDate || dateEarned,
          paymentMethod,
          notes: 'Full payment received',
        };
      } else if (paymentOption === 'partial') {
        const parsedInit = Number(initialAmount);
        if (!Number.isFinite(parsedInit) || parsedInit <= 0) {
          setError('Enter a partial payment amount greater than zero.');
          return;
        }
        if (parsedInit > parsedAmount) {
          setError('Initial payment received cannot exceed the amount earned.');
          return;
        }
        initialPayment = {
          amount: parsedInit,
          dateReceived: initialDate || dateEarned,
          paymentMethod,
          notes: 'Initial partial payment',
        };
      }
    }

    setBusy(true);
    setError(null);
    try {
      const common = {
        title: trimmedTitle,
        sourceId: sourceId || null,
        categoryId: categoryId || null,
        amountEarned: parsedAmount,
        currency,
        dateEarned,
        expectedPaymentDate: expectedPaymentDate || null,
        paymentMethod,
        payer,
        cancelled,
        linkedContentItemId: linkedContentItemId || null,
        linkedGoalId: linkedGoalId || null,
        reference,
        notes,
      };
      if (record) {
        await onUpdate(record.id, common);
      } else {
        await onCreate({ ...common, initialPayment });
      }
      onClose();
    } catch {
      setError('Could not save this income record. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const activeSources = sources.filter(
    (s) => s.status === 'active' || s.id === sourceId,
  );

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title={
        isEdit
          ? 'Edit income record'
          : expectingOnly
            ? 'Record expected payment'
            : 'Record income'
      }
      description={
        isEdit
          ? 'Update details for this income entry. Payments are managed separately in payment history to prevent double-counting.'
          : 'Record money earned and optionally log an initial full or partial payment received.'
      }
      maxWidthClass="max-w-2xl"
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-4">
        {error ? (
          <p
            role="alert"
            className="rounded-xl bg-danger-bg px-3.5 py-2.5 text-sm font-medium text-danger-text"
          >
            {error}
          </p>
        ) : null}

        <div className="flex flex-col gap-1.5">
          <label htmlFor="income-rec-title" className="text-xs font-semibold text-text-secondary">
            Title or description <span className="text-danger-text">*</span>
          </label>
          <input
            id="income-rec-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Landing page redesign for Acme"
            className="min-h-11 rounded-xl border border-border-strong bg-surface px-3.5 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
            required
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <label htmlFor="income-rec-amount" className="text-xs font-semibold text-text-secondary">
              Amount earned <span className="text-danger-text">*</span>
            </label>
            <input
              id="income-rec-amount"
              type="number"
              inputMode="decimal"
              min="0"
              step="0.01"
              value={amountEarned}
              onChange={(e) => setAmountEarned(e.target.value)}
              placeholder="0.00"
              className="tabular-nums min-h-11 rounded-xl border border-border-strong bg-surface px-3.5 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
              required
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="income-rec-currency" className="text-xs font-semibold text-text-secondary">
              Currency
            </label>
            <select
              id="income-rec-currency"
              value={currency}
              onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
              className="min-h-11 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary sm:text-sm"
            >
              {SUPPORTED_CURRENCIES.map((cur) => (
                <option key={cur.code} value={cur.code}>
                  {cur.symbol} {cur.code}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="income-rec-source" className="text-xs font-semibold text-text-secondary">
                Income source
              </label>
              {sources.length === 0 ? (
                <Link
                  to="/income/sources?new=1"
                  onClick={onClose}
                  className="text-[11px] font-semibold text-accent-text hover:underline"
                >
                  + Add source
                </Link>
              ) : null}
            </div>
            <select
              id="income-rec-source"
              value={sourceId}
              onChange={(e) => setSourceId(e.target.value)}
              className="min-h-11 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary sm:text-sm"
            >
              <option value="">Unassigned</option>
              {activeSources.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                  {s.status === 'archived' ? ' (Archived)' : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="income-rec-category" className="text-xs font-semibold text-text-secondary">
              Category
            </label>
            <select
              id="income-rec-category"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="min-h-11 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary sm:text-sm"
            >
              <option value="">Uncategorized</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="income-rec-date-earned" className="text-xs font-semibold text-text-secondary">
              Date earned <span className="text-danger-text">*</span>
            </label>
            <input
              id="income-rec-date-earned"
              type="date"
              value={dateEarned}
              onChange={(e) => setDateEarned(e.target.value)}
              className="min-h-11 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary sm:text-sm"
              required
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="income-rec-expected-date" className="text-xs font-semibold text-text-secondary">
              Expected payment date
            </label>
            <input
              id="income-rec-expected-date"
              type="date"
              value={expectedPaymentDate}
              onChange={(e) => setExpectedPaymentDate(e.target.value)}
              className="min-h-11 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary sm:text-sm"
            />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="income-rec-payer" className="text-xs font-semibold text-text-secondary">
              Client / employer / payer
            </label>
            <input
              id="income-rec-payer"
              type="text"
              value={payer}
              onChange={(e) => setPayer(e.target.value)}
              placeholder="Optional"
              className="min-h-11 rounded-xl border border-border-strong bg-surface px-3.5 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="income-rec-method" className="text-xs font-semibold text-text-secondary">
              Payment method
            </label>
            <select
              id="income-rec-method"
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              className="min-h-11 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary sm:text-sm"
            >
              <option value="">Not specified</option>
              {PAYMENT_METHODS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Initial payment section (create mode only) */}
        {!isEdit && !cancelled ? (
          <fieldset className="flex flex-col gap-3 rounded-2xl bg-subtle p-4">
            <legend className="px-1 text-xs font-semibold text-text-primary">
              Initial payment status
            </legend>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  { id: 'none', label: 'Expected (unpaid)' },
                  { id: 'partial', label: 'Partially received' },
                  { id: 'full', label: 'Fully received' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setPaymentOption(opt.id)}
                  aria-pressed={paymentOption === opt.id}
                  className={`pressable min-h-9 cursor-pointer rounded-xl border px-3 text-xs font-semibold ${
                    paymentOption === opt.id
                      ? 'border-accent bg-accent-soft text-accent-text'
                      : 'border-border-subtle bg-surface text-text-secondary hover:text-text-primary'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {paymentOption !== 'none' ? (
              <div className="grid gap-3 sm:grid-cols-2">
                {paymentOption === 'partial' ? (
                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="income-init-amount"
                      className="text-xs font-semibold text-text-secondary"
                    >
                      Amount received so far <span className="text-danger-text">*</span>
                    </label>
                    <input
                      id="income-init-amount"
                      type="number"
                      inputMode="decimal"
                      min="0"
                      step="0.01"
                      value={initialAmount}
                      onChange={(e) => setInitialAmount(e.target.value)}
                      placeholder="0.00"
                      className="tabular-nums min-h-10 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary sm:text-sm"
                      required
                    />
                  </div>
                ) : null}

                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="income-init-date"
                    className="text-xs font-semibold text-text-secondary"
                  >
                    Date received
                  </label>
                  <input
                    id="income-init-date"
                    type="date"
                    value={initialDate}
                    onChange={(e) => setInitialDate(e.target.value)}
                    className="min-h-10 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary sm:text-sm"
                  />
                </div>
              </div>
            ) : null}
          </fieldset>
        ) : null}

        {/* Optional cross-module links */}
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="income-rec-content" className="text-xs font-semibold text-text-secondary">
              Link to Content item (optional)
            </label>
            <select
              id="income-rec-content"
              value={linkedContentItemId}
              onChange={(e) => setLinkedContentItemId(e.target.value)}
              className="min-h-11 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary sm:text-sm"
            >
              <option value="">None</option>
              {crossLinks.contentItems.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.title}
                  {item.subtitle ? ` (${item.subtitle})` : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="income-rec-goal" className="text-xs font-semibold text-text-secondary">
              Link to Annual Goal (optional)
            </label>
            <select
              id="income-rec-goal"
              value={linkedGoalId}
              onChange={(e) => setLinkedGoalId(e.target.value)}
              className="min-h-11 rounded-xl border border-border-strong bg-surface px-3 text-base text-text-primary sm:text-sm"
            >
              <option value="">None</option>
              {crossLinks.goals.map((goal) => (
                <option key={goal.id} value={goal.id}>
                  {goal.title}
                  {goal.subtitle ? ` (${goal.subtitle})` : ''}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="income-rec-reference" className="text-xs font-semibold text-text-secondary">
            Reference / invoice number
          </label>
          <input
            id="income-rec-reference"
            type="text"
            value={reference}
            onChange={(e) => setReference(e.target.value)}
            placeholder="Optional invoice ID, receipt ref, or link"
            className="min-h-11 rounded-xl border border-border-strong bg-surface px-3.5 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="income-rec-notes" className="text-xs font-semibold text-text-secondary">
            Notes
          </label>
          <textarea
            id="income-rec-notes"
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Additional details about deliverables, terms, or context…"
            className="rounded-xl border border-border-strong bg-surface px-3.5 py-2.5 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
          />
        </div>

        {isEdit ? (
          <label className="inline-flex cursor-pointer items-center gap-2.5 rounded-xl bg-subtle px-3.5 py-2.5 text-sm text-text-primary">
            <input
              type="checkbox"
              checked={cancelled}
              onChange={(e) => setCancelled(e.target.checked)}
              className="h-4 w-4 accent-[var(--accent)]"
            />
            <span>Mark as cancelled (excluded from earned, received, and outstanding totals)</span>
          </label>
        ) : null}

        <div className="flex flex-wrap justify-end gap-2.5 border-t border-border-subtle pt-4">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="pressable min-h-11 cursor-pointer rounded-xl border border-border-strong bg-subtle px-4 text-sm font-medium text-text-primary hover:bg-accent-soft"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy}
            className="pressable min-h-11 cursor-pointer rounded-xl bg-accent px-5 text-sm font-semibold text-accent-ink hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busy ? 'Saving…' : isEdit ? 'Save changes' : 'Save record'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}