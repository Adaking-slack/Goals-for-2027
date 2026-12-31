import { db } from '@/db/database';
import { DEFAULT_INCOME_CATEGORIES } from './constants';
import { deriveIncomeRecord, todayIsoDate } from './calculations';
import type {
  CurrencyCode,
  IncomeCategory,
  IncomeFrequency,
  IncomePayment,
  IncomeRecord,
  IncomeSource,
  IncomeSourceType,
  IncomeTarget,
  TargetMeasurement,
  TargetPeriodType,
} from './types';

let seedPromise: Promise<void> | null = null;

function makeId(prefix: string): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Seeds the 8 initial income category labels once when empty.
 * Intentionally inserts zero fake transactions, sources, payments, or targets.
 */
export async function ensureIncomeCategoriesSeeded(): Promise<void> {
  if (seedPromise) return seedPromise;

  seedPromise = (async () => {
    const count = await db.incomeCategories.count();
    if (count > 0) return;

    const now = new Date().toISOString();
    const defaults: IncomeCategory[] = DEFAULT_INCOME_CATEGORIES.map((name, index) => ({
      id: `icat-default-${index + 1}`,
      name,
      sortOrder: index,
      createdAt: now,
    }));
    await db.incomeCategories.bulkPut(defaults);
  })();

  return seedPromise;
}

export interface IncomeSnapshot {
  records: IncomeRecord[];
  sources: IncomeSource[];
  categories: IncomeCategory[];
  targets: IncomeTarget[];
  payments: IncomePayment[];
}

export interface CrossLinkOption {
  id: string;
  title: string;
  subtitle?: string;
}

export interface IncomeCrossLinks {
  contentItems: CrossLinkOption[];
  goals: CrossLinkOption[];
}

export interface CreateIncomeRecordInput {
  title: string;
  sourceId: string | null;
  categoryId: string | null;
  amountEarned: number;
  currency: CurrencyCode;
  dateEarned: string;
  expectedPaymentDate: string | null;
  paymentMethod: string;
  payer: string;
  cancelled?: boolean;
  linkedContentItemId: string | null;
  linkedGoalId: string | null;
  reference: string;
  notes: string;
  /** Optional initial payment recorded atomically with the new record. */
  initialPayment?: {
    amount: number;
    dateReceived: string;
    paymentMethod: string;
    notes: string;
  } | null;
}

export interface UpdateIncomeRecordInput {
  title: string;
  sourceId: string | null;
  categoryId: string | null;
  amountEarned: number;
  currency: CurrencyCode;
  dateEarned: string;
  expectedPaymentDate: string | null;
  paymentMethod: string;
  payer: string;
  cancelled: boolean;
  linkedContentItemId: string | null;
  linkedGoalId: string | null;
  reference: string;
  notes: string;
}

export interface IncomeSourceInput {
  name: string;
  categoryId: string | null;
  description: string;
  incomeType: IncomeSourceType;
  frequency: IncomeFrequency;
  startDate: string | null;
  linkedSkillOrProject: string;
  notes: string;
}

export interface IncomeTargetInput {
  periodType: TargetPeriodType;
  year: number;
  month: number | null;
  targetAmount: number;
  currency: CurrencyCode;
  measurement: TargetMeasurement;
  linkedGoalId: string | null;
  notes: string;
}

export interface IncomePaymentInput {
  incomeRecordId: string;
  amount: number;
  dateReceived: string;
  paymentMethod: string;
  notes: string;
}

async function syncParentSettlementDate(recordId: string): Promise<void> {
  const record = await db.incomeRecords.get(recordId);
  if (!record) return;

  const payments = await db.incomePayments
    .where('incomeRecordId')
    .equals(recordId)
    .toArray();
  const derived = deriveIncomeRecord(record, payments);

  let nextDateReceived: string | null = null;
  if (derived.status === 'received' && payments.length > 0) {
    nextDateReceived = payments
      .map((p) => p.dateReceived)
      .sort((a, b) => b.localeCompare(a))[0];
  }

  if (record.dateReceived !== nextDateReceived) {
    await db.incomeRecords.update(recordId, {
      dateReceived: nextDateReceived,
      updatedAt: new Date().toISOString(),
    });
  }
}

export const incomeRepository = {
  async loadSnapshot(): Promise<IncomeSnapshot> {
    await ensureIncomeCategoriesSeeded();

    const [records, sources, categories, targets, payments] = await Promise.all([
      db.incomeRecords.toArray(),
      db.incomeSources.toArray(),
      db.incomeCategories.orderBy('sortOrder').toArray(),
      db.incomeTargets.toArray(),
      db.incomePayments.toArray(),
    ]);

    return { records, sources, categories, targets, payments };
  },

  async loadCrossLinks(): Promise<IncomeCrossLinks> {
    const [contentRows, goalRows] = await Promise.all([
      db.contentItems.toArray(),
      db.goals.toArray(),
    ]);

    const contentItems: CrossLinkOption[] = contentRows
      .filter((c) => !c.archivedAt)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .map((c) => ({
        id: c.id,
        title: c.title,
        subtitle: c.platform || undefined,
      }));

    const goals: CrossLinkOption[] = goalRows
      .filter((g) => !g.archivedAt)
      .sort((a, b) => b.year - a.year || a.title.localeCompare(b.title))
      .map((g) => ({
        id: g.id,
        title: g.title,
        subtitle: String(g.year),
      }));

    return { contentItems, goals };
  },

  // --- Categories ---
  async createCategory(name: string): Promise<IncomeCategory> {
    const existing = await db.incomeCategories.toArray();
    const maxSort = existing.reduce((max, c) => Math.max(max, c.sortOrder), -1);
    const category: IncomeCategory = {
      id: makeId('icat'),
      name: name.trim(),
      sortOrder: maxSort + 1,
      createdAt: new Date().toISOString(),
    };
    await db.incomeCategories.put(category);
    return category;
  },

  async renameCategory(id: string, name: string): Promise<void> {
    await db.incomeCategories.update(id, { name: name.trim() });
  },

  async deleteCategory(id: string): Promise<void> {
    await db.transaction(
      'rw',
      [db.incomeCategories, db.incomeRecords, db.incomeSources],
      async () => {
        await db.incomeCategories.delete(id);
        await db.incomeRecords
          .where('categoryId')
          .equals(id)
          .modify({ categoryId: null, updatedAt: new Date().toISOString() });
        await db.incomeSources
          .where('categoryId')
          .equals(id)
          .modify({ categoryId: null, updatedAt: new Date().toISOString() });
      },
    );
  },

  // --- Sources ---
  async createSource(input: IncomeSourceInput): Promise<IncomeSource> {
    const now = new Date().toISOString();
    const source: IncomeSource = {
      id: makeId('isrc'),
      name: input.name.trim(),
      categoryId: input.categoryId || null,
      description: input.description.trim(),
      incomeType: input.incomeType,
      frequency: input.frequency,
      startDate: input.startDate || null,
      status: 'active',
      linkedSkillOrProject: input.linkedSkillOrProject.trim(),
      notes: input.notes.trim(),
      createdAt: now,
      updatedAt: now,
    };
    await db.incomeSources.put(source);
    return source;
  },

  async updateSource(id: string, input: IncomeSourceInput): Promise<void> {
    await db.incomeSources.update(id, {
      name: input.name.trim(),
      categoryId: input.categoryId || null,
      description: input.description.trim(),
      incomeType: input.incomeType,
      frequency: input.frequency,
      startDate: input.startDate || null,
      linkedSkillOrProject: input.linkedSkillOrProject.trim(),
      notes: input.notes.trim(),
      updatedAt: new Date().toISOString(),
    });
  },

  async setSourceArchived(id: string, archived: boolean): Promise<void> {
    await db.incomeSources.update(id, {
      status: archived ? 'archived' : 'active',
      updatedAt: new Date().toISOString(),
    });
  },

  async deleteSource(id: string): Promise<void> {
    await db.transaction('rw', [db.incomeSources, db.incomeRecords], async () => {
      await db.incomeSources.delete(id);
      await db.incomeRecords
        .where('sourceId')
        .equals(id)
        .modify({ sourceId: null, updatedAt: new Date().toISOString() });
    });
  },

  // --- Records ---
  async createRecord(input: CreateIncomeRecordInput): Promise<IncomeRecord> {
    const now = new Date().toISOString();
    const initialAmount = input.initialPayment?.amount ?? 0;
    const isSettledOnCreate =
      !input.cancelled && initialAmount >= input.amountEarned && input.amountEarned > 0;

    const record: IncomeRecord = {
      id: makeId('irec'),
      title: input.title.trim(),
      sourceId: input.sourceId || null,
      categoryId: input.categoryId || null,
      amountEarned: input.amountEarned,
      currency: input.currency,
      dateEarned: input.dateEarned,
      expectedPaymentDate: input.expectedPaymentDate || null,
      dateReceived: isSettledOnCreate ? input.initialPayment?.dateReceived ?? input.dateEarned : null,
      paymentMethod: input.paymentMethod.trim(),
      payer: input.payer.trim(),
      cancelled: Boolean(input.cancelled),
      archivedAt: null,
      linkedContentItemId: input.linkedContentItemId || null,
      linkedGoalId: input.linkedGoalId || null,
      reference: input.reference.trim(),
      notes: input.notes.trim(),
      createdAt: now,
      updatedAt: now,
    };

    await db.transaction('rw', [db.incomeRecords, db.incomePayments], async () => {
      await db.incomeRecords.put(record);
      if (!record.cancelled && input.initialPayment && input.initialPayment.amount > 0) {
        const payment: IncomePayment = {
          id: makeId('ipay'),
          incomeRecordId: record.id,
          amount: input.initialPayment.amount,
          currency: record.currency,
          dateReceived: input.initialPayment.dateReceived || record.dateEarned,
          paymentMethod: input.initialPayment.paymentMethod.trim() || record.paymentMethod,
          notes: input.initialPayment.notes.trim() || 'Initial payment',
          createdAt: now,
        };
        await db.incomePayments.put(payment);
      }
    });

    return record;
  },

  async updateRecord(id: string, input: UpdateIncomeRecordInput): Promise<void> {
    await db.transaction('rw', [db.incomeRecords, db.incomePayments], async () => {
      await db.incomeRecords.update(id, {
        title: input.title.trim(),
        sourceId: input.sourceId || null,
        categoryId: input.categoryId || null,
        amountEarned: input.amountEarned,
        currency: input.currency,
        dateEarned: input.dateEarned,
        expectedPaymentDate: input.expectedPaymentDate || null,
        paymentMethod: input.paymentMethod.trim(),
        payer: input.payer.trim(),
        cancelled: input.cancelled,
        linkedContentItemId: input.linkedContentItemId || null,
        linkedGoalId: input.linkedGoalId || null,
        reference: input.reference.trim(),
        notes: input.notes.trim(),
        updatedAt: new Date().toISOString(),
      });
      // Keep child payment currency aligned with record currency if changed
      await db.incomePayments
        .where('incomeRecordId')
        .equals(id)
        .modify({ currency: input.currency });
      await syncParentSettlementDate(id);
    });
  },

  async duplicateRecord(id: string): Promise<IncomeRecord | null> {
    const existing = await db.incomeRecords.get(id);
    if (!existing) return null;

    const now = new Date().toISOString();
    const copy: IncomeRecord = {
      ...existing,
      id: makeId('irec'),
      title: `${existing.title} (Copy)`,
      dateEarned: todayIsoDate(),
      dateReceived: null,
      cancelled: false,
      archivedAt: null,
      createdAt: now,
      updatedAt: now,
    };
    // Intentionally does NOT clone payments to prevent double-counting.
    await db.incomeRecords.put(copy);
    return copy;
  },

  async setRecordCancelled(id: string, cancelled: boolean): Promise<void> {
    await db.transaction('rw', [db.incomeRecords, db.incomePayments], async () => {
      await db.incomeRecords.update(id, {
        cancelled,
        updatedAt: new Date().toISOString(),
      });
      await syncParentSettlementDate(id);
    });
  },

  async setRecordArchived(id: string, archived: boolean): Promise<void> {
    await db.incomeRecords.update(id, {
      archivedAt: archived ? new Date().toISOString() : null,
      updatedAt: new Date().toISOString(),
    });
  },

  async deleteRecord(id: string): Promise<void> {
    await db.transaction('rw', [db.incomeRecords, db.incomePayments], async () => {
      await db.incomePayments.where('incomeRecordId').equals(id).delete();
      await db.incomeRecords.delete(id);
    });
  },

  // --- Payments ---
  async addPayment(input: IncomePaymentInput): Promise<IncomePayment> {
    const record = await db.incomeRecords.get(input.incomeRecordId);
    if (!record) {
      throw new Error('Parent income record not found.');
    }
    const payment: IncomePayment = {
      id: makeId('ipay'),
      incomeRecordId: input.incomeRecordId,
      amount: input.amount,
      currency: record.currency,
      dateReceived: input.dateReceived,
      paymentMethod: input.paymentMethod.trim(),
      notes: input.notes.trim(),
      createdAt: new Date().toISOString(),
    };
    await db.transaction('rw', [db.incomeRecords, db.incomePayments], async () => {
      await db.incomePayments.put(payment);
      await syncParentSettlementDate(input.incomeRecordId);
    });
    return payment;
  },

  async updatePayment(
    id: string,
    updates: Pick<IncomePayment, 'amount' | 'dateReceived' | 'paymentMethod' | 'notes'>,
  ): Promise<void> {
    await db.transaction('rw', [db.incomeRecords, db.incomePayments], async () => {
      const existing = await db.incomePayments.get(id);
      if (!existing) return;
      await db.incomePayments.update(id, {
        amount: updates.amount,
        dateReceived: updates.dateReceived,
        paymentMethod: updates.paymentMethod.trim(),
        notes: updates.notes.trim(),
      });
      await syncParentSettlementDate(existing.incomeRecordId);
    });
  },

  async deletePayment(id: string): Promise<void> {
    await db.transaction('rw', [db.incomeRecords, db.incomePayments], async () => {
      const existing = await db.incomePayments.get(id);
      if (!existing) return;
      await db.incomePayments.delete(id);
      await syncParentSettlementDate(existing.incomeRecordId);
    });
  },

  // --- Targets ---
  async upsertTarget(input: IncomeTargetInput): Promise<IncomeTarget> {
    const now = new Date().toISOString();
    const existingList = await db.incomeTargets
      .where('year')
      .equals(input.year)
      .toArray();
    const existing = existingList.find(
      (t) =>
        t.periodType === input.periodType &&
        t.currency === input.currency &&
        (input.periodType === 'annual' ? t.month === null : t.month === input.month),
    );

    const target: IncomeTarget = {
      id: existing?.id ?? makeId('itgt'),
      periodType: input.periodType,
      year: input.year,
      month: input.periodType === 'annual' ? null : input.month,
      targetAmount: input.targetAmount,
      currency: input.currency,
      measurement: input.measurement,
      linkedGoalId: input.linkedGoalId || null,
      notes: input.notes.trim(),
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    await db.incomeTargets.put(target);
    return target;
  },

  async deleteTarget(id: string): Promise<void> {
    await db.incomeTargets.delete(id);
  },
};