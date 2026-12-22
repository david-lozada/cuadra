'use client';

import { useQuery } from '@tanstack/react-query';
import { stockService } from '@/features/stocks/services/stock.service';
import { accountsReceivableService } from '@/features/accounts-receivable/services/accounts-receivable.service';

export function useNavBadges(options: { inventory: boolean; receivables: boolean }) {
  const stockQuery = useQuery({
    queryKey: ['nav-badges', 'stock-alerts'],
    queryFn: () => stockService.getAlerts(),
    enabled: options.inventory,
    retry: 0,
  });

  const arQuery = useQuery({
    queryKey: ['nav-badges', 'ar-overdue'],
    queryFn: () => accountsReceivableService.getAll('overdue'),
    enabled: options.receivables,
    retry: 0,
  });

  return {
    stocks: stockQuery.data?.length ?? 0,
    accountsReceivable: arQuery.data?.length ?? 0,
  };
}
