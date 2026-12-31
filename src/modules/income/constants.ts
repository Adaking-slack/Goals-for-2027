import type {
  CurrencyCode,
  IncomeFrequency,
  IncomeSourceType,
  PaymentStatus,
} from './types';

export const DEFAULT_CURRENCY: CurrencyCode = 'NGN';

export const SUPPORTED_CURRENCIES: Array<{ code: CurrencyCode; symbol: string; label: string }> = [
  { code: 'NGN', symbol: '₦', label: 'Nigerian Naira (₦)' },
  { code: 'USD', symbol: '$', label: 'US Dollar ($)' },
  { code: 'GBP', symbol: '£', label: 'British Pound (£)' },
  { code: 'EUR', symbol: '€', label: 'Euro (€)' },
  { code: 'CAD', symbol: 'CA$', label: 'Canadian Dollar (CA$)' },
];

export const DEFAULT_INCOME_CATEGORIES: readonly string[] = [
  'Salary',
  'Freelance Services',
  'Consulting',
  'Content Creation',
  'Digital Products',
  'Business Income',
  'Investments and Interest',
  'Gifts and Other Income',
] as const;

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  expected: 'Expected',
  partial: 'Partially Received',
  received: 'Received',
  overdue: 'Overdue',
  cancelled: 'Cancelled',
};

export const INCOME_FREQUENCY_LABELS: Record<IncomeFrequency, string> = {
  one_time: 'One-time',
  daily: 'Daily',
  weekly: 'Weekly',
  monthly: 'Monthly',
  quarterly: 'Quarterly',
  annually: 'Annually',
  irregular: 'Irregular',
};

export const INCOME_SOURCE_TYPE_LABELS: Record<IncomeSourceType, string> = {
  employment: 'Employment',
  freelance: 'Freelance',
  consulting: 'Consulting',
  content: 'Content Creation',
  digital_product: 'Digital Products',
  business: 'Side Business',
  investment: 'Investment',
  other: 'Other',
};

export const PAYMENT_METHODS: readonly string[] = [
  'Bank transfer',
  'Cash',
  'Card / POS',
  'PayPal / Wise',
  'Mobile money',
  'Crypto',
  'Other',
] as const;

export const MONTH_NAMES: readonly string[] = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;
