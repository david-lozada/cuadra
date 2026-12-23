'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { casheaReceivableService } from '../services/cashea-receivable.service';
import type {
  CasheaStatusFilter,
  SettleCasheaReceivableRequest,
} from '../models/cashea-receivable.model';

export function useCasheaReceivables(
  status: CasheaStatusFilter,
  from?: string,
  to?: string,
  enabled = true,
) {
  return useQuery({
    queryKey: ['cashea-receivables', status, from, to],
    queryFn: () => casheaReceivableService.getAll(status, from, to),
    enabled,
  });
}

export function useSettleCasheaReceivable() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: SettleCasheaReceivableRequest }) =>
      casheaReceivableService.settle(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cashea-receivables'] });
    },
  });
}
