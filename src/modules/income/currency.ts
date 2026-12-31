import type { CurrencyCode } from './types';

const LOCALE_BY_CURRENCY: Record<CurrencyCode, string> = {
  NGN: 'en-NG',
  USD: 'en-US',
  GBP: 'en-GB',
  EUR: 'de-DE',
  CAD: 'en-CA',
};

export function formatMoney(amount: number, currency: CurrencyCode = 'NGN'): string {
  try {
    return new Intl.NumberFormat(LOCALE_BY_CURRENCY[currency] ?? 'en-US', {
      style: 'currency',
      currency,
      minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
  }
}

export function formatShortMoney(amount: number, currency: CurrencyCode = 'NGN'): string {
  const symbol =
    currency === 'NGN'
      ? '₦'
      : currency === 'USD'
        ? '$'
        : currency === 'GBP'
          ? '£'
          : currency === 'EUR'
            ? '€'
            : 'CA$';
  if (Math.abs(amount) >= 1_000_000) {
    return `${symbol}${(amount / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  }
  if (Math.abs(amount) >= 1_000) {
    return `${symbol}${(amount / 1_000).toFixed(1).replace(/\.0$/, '')}k`;
  }
  return formatMoney(amount, currency);
}
