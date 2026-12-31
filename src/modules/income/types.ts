export type CurrencyCode = 'NGN' | 'USD' | 'GBP' | 'EUR' | 'CAD';

export type PaymentStatus =
  | 'expected'
  | 'partial'
  | 'received'
  | 'overdue'
  | 'cancelled';

export type IncomeFrequency =
  | 'one_time'
  | 'daily'
  | 'weekly'
  | 'monthly'
  | 'quarterly'
  | 'annually'
  | 'irregular';

export type IncomeSourceType =
  | 'employment'
  | 'freelance'
  | 'consulting'
  | 'content'
  | 'digital_product'
  | 'business'
  | 'investment'
  | 'other';

export type TargetPeriodType = 'monthly' | 'annual';

export type TargetMeasurement = 'received' | 'earned';

export interface IncomeCategory {
  id: string;
  name: string;
  sortOrder: number;
  createdAt: string;
}

export interface IncomeSource {
  id: string;
  name: string;
  categoryId: string | null;
  description: string;
  incomeType: IncomeSourceType;
  frequency: IncomeFrequency;
  startDate: string | null;
  status: 'active' | 'archived';
  /** Optional link to a skill/project label or ID for future modules. */
  linkedSkillOrProject: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface IncomeRecord {
  id: string;
  title: string;
  sourceId: string | null;
  categoryId: string | null;
  amountEarned: number;
  currency: CurrencyCode;
  dateEarned: string; // YYYY-MM-DD
  expectedPaymentDate: string | null; // YYYY-MM-DD
  dateReceived: string | null; // YYYY-MM-DD when settled
  paymentMethod: string;
  payer: string; // Client, employer, or organization
  /** Explicit flag for cancelled entries (never counted in totals). */
  cancelled: boolean;
  /** Archived entries remain in historical reports. */
  archivedAt: string | null;
  /** Optional link to a Content Creation Workspace item ID. */
  linkedContentItemId: string | null;
  /** Optional link to an Annual Goal ID. */
  linkedGoalId: string | null;
  reference: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * Individual payment transaction received against an IncomeRecord.
 * Supports partial payments with full preserved history and prevents double-counting.
 */
export interface IncomePayment {
  id: string;
  incomeRecordId: string;
  amount: number;
  currency: CurrencyCode;
  dateReceived: string; // YYYY-MM-DD
  paymentMethod: string;
  notes: string;
  createdAt: string;
}

export interface IncomeTarget {
  id: string;
  periodType: TargetPeriodType;
  year: number;
  /** 1–12 when periodType === 'monthly', null for 'annual'. */
  month: number | null;
  targetAmount: number;
  currency: CurrencyCode;
  measurement: TargetMeasurement;
  /** Optional link to a financial Annual Goal ID (avoids conflicting duplicate targets). */
  linkedGoalId: string | null;
  notes: string;
  createdAt: string;
  updatedAt: string;
}
