'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { paymentAccountService } from '../services/payment-account.service';
import type { PaymentAccountPayload } from '../models/payment-account.model';

export function usePaymentAccounts(activeOnly = false) {
  const queryClient = useQueryClient();
  const queryKey = ['paymentAccounts', activeOnly ? 'active' : 'all'];

  const query = useQuery({
    queryKey,
    queryFn: () => paymentAccountService.list(activeOnly),
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['paymentAccounts'] });
    queryClient.invalidateQueries({ queryKey: ['pagoMovilConfig'] });
  };

  const create = useMutation({
    mutationFn: (data: PaymentAccountPayload) => paymentAccountService.create(data),
    onSettled: invalidate,
  });
  const update = useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: string;
      data: Partial<PaymentAccountPayload>;
    }) => paymentAccountService.update(id, data),
    onSettled: invalidate,
  });
  const setActive = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      paymentAccountService.setActive(id, isActive),
    onSettled: invalidate,
  });
  const setDefault = useMutation({
    mutationFn: (id: string) => paymentAccountService.setDefault(id),
    onSettled: invalidate,
  });
  const remove = useMutation({
    mutationFn: (id: string) => paymentAccountService.remove(id),
    onSettled: invalidate,
  });

  return {
    accounts: query.data ?? [],
    loading: query.isLoading,
    error: query.error,
    create,
    update,
    setActive,
    setDefault,
    remove,
  };
}

export function useActivePaymentAccounts() {
  return useQuery({
    queryKey: ['paymentAccounts', 'active'],
    queryFn: () => paymentAccountService.list(true),
    retry: false,
    staleTime: 60_000,
  });
}
