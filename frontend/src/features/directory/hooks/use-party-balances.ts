'use client';

import { useQuery } from '@tanstack/react-query';
import { accountsReceivableService } from '@/features/accounts-receivable/services/accounts-receivable.service';
import { accountsPayableService } from '@/features/accounts-payable/services/accounts-payable.service';
import { aggregatePartyBalances, type PartyBalance } from '../lib/balances';

export function useReceivableBalances(enabled: boolean) {
  return useQuery({
    queryKey: ['directory', 'receivable-balances'],
    enabled,
    retry: false,
    queryFn: async (): Promise<Map<string, PartyBalance>> => {
      const rows = await accountsReceivableService.getAll('open');
      return aggregatePartyBalances(
        rows.map((row) => ({
          partyId: row.customerId,
          balance: row.balance,
          status: row.status,
        })),
      );
    },
  });
}

export function usePayableBalances(enabled: boolean) {
  return useQuery({
    queryKey: ['directory', 'payable-balances'],
    enabled,
    retry: false,
    queryFn: async (): Promise<Map<string, PartyBalance>> => {
      const rows = await accountsPayableService.getAll('open');
      return aggregatePartyBalances(
        rows.map((row) => ({
          partyId: row.supplierId,
          balance: row.balance,
          status: row.status,
        })),
      );
    },
  });
}
