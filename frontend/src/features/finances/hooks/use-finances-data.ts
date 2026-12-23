'use client';

import { useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { accountsReceivableService } from '@/features/accounts-receivable/services/accounts-receivable.service';
import { accountsPayableService } from '@/features/accounts-payable/services/accounts-payable.service';
import { customerService } from '@/features/customers/services/customer.service';
import { supplierService } from '@/features/suppliers/services/supplier.service';
import { exchangeRateService } from '@/features/exchange-rates/services/exchange-rate.service';
import type { RegisterArPaymentRequest } from '@/features/accounts-receivable/models/accounts-receivable.model';
import type { RegisterApPaymentRequest } from '@/features/accounts-payable/models/accounts-payable.model';
import { usePlanLevel } from '@/hooks/use-plan-level';
import { useAuth } from '@/providers/auth-provider';
import { hasMinLevel, ROLE_LEVEL } from '@/lib/auth/roles';
import type { FinanceKind, FinanceRow } from '../models/finance-row.model';

export function useFinancesData(kind: FinanceKind) {
  const queryClient = useQueryClient();
  const { effectiveRoleSlug } = useAuth();
  const canUsePayables = usePlanLevel('negocio');
  const canReadPayables = hasMinLevel(effectiveRoleSlug, ROLE_LEVEL.manager);
  const loadPayables = (canUsePayables && canReadPayables) || kind === 'payable';

  const receivablesQuery = useQuery({
    queryKey: ['accounts-receivable', 'all'],
    queryFn: () => accountsReceivableService.getAll('all'),
  });
  const payablesQuery = useQuery({
    queryKey: ['accounts-payable', 'all'],
    queryFn: () => accountsPayableService.getAll('all'),
    enabled: loadPayables,
    retry: false,
  });
  const customersQuery = useQuery({
    queryKey: ['customers'],
    queryFn: () => customerService.getAll(true),
    enabled: kind === 'receivable',
  });
  const suppliersQuery = useQuery({
    queryKey: ['suppliers'],
    queryFn: () => supplierService.getAll(true),
    enabled: loadPayables,
  });
  // GET /exchange-rates/latest is @PlanLevel('basico'); a miss only hides USD labels.
  const rateQuery = useQuery({
    queryKey: ['exchange-rates', 'latest'],
    queryFn: () => exchangeRateService.getLatest(),
  });

  const customerMap = useMemo(() => {
    const map = new Map<string, { taxId: string | null; phone: string | null }>();
    for (const customer of customersQuery.data ?? []) {
      map.set(customer.id, {
        taxId: customer.idCardNumber ?? null,
        phone: customer.phoneNumber ?? null,
      });
    }
    return map;
  }, [customersQuery.data]);

  const supplierMap = useMemo(() => {
    const map = new Map<string, { taxId: string | null; phone: string | null }>();
    for (const supplier of suppliersQuery.data ?? []) {
      map.set(supplier.id, {
        taxId: supplier.taxId ?? null,
        phone: supplier.phoneNumber ?? null,
      });
    }
    return map;
  }, [suppliersQuery.data]);

  const receivables: FinanceRow[] = useMemo(
    () =>
      (receivablesQuery.data ?? []).map((row) => {
        const extra = row.customerId ? customerMap.get(row.customerId) : undefined;
        return {
          id: row.id,
          amount: row.amount,
          credit: row.credit,
          balance: row.balance,
          issueDate: row.issueDate,
          dueDate: row.dueDate,
          status: row.status,
          partyId: row.customerId,
          partyName: row.customerName,
          partyTaxId: extra?.taxId ?? null,
          partyPhone: extra?.phone ?? null,
          documentCode: row.saleCode,
        };
      }),
    [receivablesQuery.data, customerMap],
  );

  const payables: FinanceRow[] = useMemo(
    () =>
      (payablesQuery.data ?? []).map((row) => {
        const extra = row.supplierId ? supplierMap.get(row.supplierId) : undefined;
        return {
          id: row.id,
          amount: row.amount,
          credit: row.credit,
          balance: row.balance,
          issueDate: row.issueDate,
          dueDate: row.dueDate,
          status: row.status,
          partyId: row.supplierId,
          partyName: row.supplierName,
          partyTaxId: extra?.taxId ?? null,
          partyPhone: extra?.phone ?? null,
          documentCode: row.purchaseOrderCode,
        };
      }),
    [payablesQuery.data, supplierMap],
  );

  const registerArPayment = useMutation({
    mutationFn: ({ id, data }: { id: string; data: RegisterArPaymentRequest }) =>
      accountsReceivableService.registerPayment(id, data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['accounts-receivable'] });
    },
  });

  const registerApPayment = useMutation({
    mutationFn: ({ id, data }: { id: string; data: RegisterApPaymentRequest }) =>
      accountsPayableService.registerPayment(id, data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['accounts-payable'] });
    },
  });

  const isLoading =
    kind === 'receivable'
      ? receivablesQuery.isLoading || customersQuery.isLoading
      : payablesQuery.isLoading || suppliersQuery.isLoading;

  const isError = kind === 'receivable' ? receivablesQuery.isError : payablesQuery.isError;

  const showCounterpart =
    kind === 'payable' || (canUsePayables && canReadPayables && !payablesQuery.isError);

  const counterpartTotal = showCounterpart
    ? kind === 'receivable'
      ? payables.filter((row) => row.status === 0 && row.balance > 0.01).reduce((sum, row) => sum + row.balance, 0)
      : receivables.filter((row) => row.status === 0 && row.balance > 0.01).reduce((sum, row) => sum + row.balance, 0)
    : 0;

  return {
    kind,
    receivables,
    payables,
    rows: kind === 'receivable' ? receivables : payables,
    counterpartTotal,
    showCounterpart,
    rateBcvUsd: rateQuery.data?.rateBcvUsd ?? null,
    isLoading,
    isError,
    registerPayment: kind === 'receivable' ? registerArPayment : registerApPayment,
  };
}
