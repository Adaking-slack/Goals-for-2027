import type { PaymentStatus } from '../types';

export const STATUS_BADGE_CLASS: Record<PaymentStatus, string> = {
  expected: 'bg-subtle text-text-secondary',
  partial: 'bg-warning-bg text-warning-text',
  received: 'bg-success-bg text-success-text',
  overdue: 'bg-danger-bg text-danger-text',
  cancelled: 'bg-subtle text-text-muted line-through',
};