'use client';

import { useQuery } from '@tanstack/react-query';
import { exchangeRateService } from '@/features/exchange-rates/services/exchange-rate.service';
import { previousBcvRate } from '@/lib/exchange/format-bcv';

export function useLatestBcvRate() {
  const latestQuery = useQuery({
    queryKey: ['exchangeRates', 'latest'],
    queryFn: () => exchangeRateService.getLatest(),
    retry: 1,
  });

  const historyQuery = useQuery({
    queryKey: ['exchangeRates'],
    queryFn: () => exchangeRateService.getAll(),
    retry: 1,
    enabled: Boolean(latestQuery.data?.rateBcvUsd),
  });

  const rate = latestQuery.data?.rateBcvUsd ?? null;
  const previousRate =
    rate != null && latestQuery.data?.date
      ? previousBcvRate(historyQuery.data ?? [], latestQuery.data.date)
      : null;

  return {
    rate: latestQuery.isError ? null : rate,
    previousRate,
    isLoading: latestQuery.isLoading,
  };
}
