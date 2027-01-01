import { useCallback, useEffect, useState } from 'react';
import { DEFAULT_CURRENCY } from './constants';
import { incomeRepository, type IncomeSnapshot } from './repository';
import type { CurrencyCode } from './types';
import { useSyncRefresh } from '@/sync/events';

const INCOME_SYNC_TABLES = [
  'incomeRecords',
  'incomeSources',
  'incomeCategories',
  'incomeTargets',
  'incomePayments',
] as const;

const CURRENCY_PREF_KEY = 'lifeos-income-currency';

const EMPTY_SNAPSHOT: IncomeSnapshot = {
  records: [],
  sources: [],
  categories: [],
  targets: [],
  payments: [],
};

function readInitialCurrency(): CurrencyCode {
  try {
    const raw = localStorage.getItem(CURRENCY_PREF_KEY);
    if (raw === 'NGN' || raw === 'USD' || raw === 'GBP' || raw === 'EUR' || raw === 'CAD') {
      return raw;
    }
  } catch {
    // Ignore storage errors
  }
  return DEFAULT_CURRENCY;
}

export function useIncome() {
  const [snapshot, setSnapshot] = useState<IncomeSnapshot>(EMPTY_SNAPSHOT);
  const [activeCurrency, setActiveCurrencyState] = useState<CurrencyCode>(readInitialCurrency);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const setActiveCurrency = useCallback((currency: CurrencyCode) => {
    setActiveCurrencyState(currency);
    try {
      localStorage.setItem(CURRENCY_PREF_KEY, currency);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const next = await incomeRepository.loadSnapshot();
      setSnapshot(next);
    } catch {
      setError('Unable to load income data from local storage. Try reloading the page.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useSyncRefresh(INCOME_SYNC_TABLES, refresh);

  return {
    snapshot,
    activeCurrency,
    setActiveCurrency,
    loading,
    error,
    refresh,
  };
}
