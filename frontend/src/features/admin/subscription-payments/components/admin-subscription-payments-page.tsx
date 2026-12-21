'use client';

import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { DataTable, Column } from '@/components/ui/data-table';
import { useI18n } from '@/i18n';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { subscriptionPaymentService } from '@/features/billing/services/subscription-payment.service';
import type { SubscriptionPayment } from '@/features/billing/models/subscription-payment.model';
import { sileo } from 'sileo';

function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleDateString();
}

function StatusBadge({ status }: { status: string }) {
  const colors: Record<string, string> = {
    pending: 'bg-warning-surface text-warning',
    approved: 'bg-success-surface text-success',
    rejected: 'bg-danger-surface text-destructive',
  };
  return <Badge variant="outline" className={colors[status] ?? ''}>{status}</Badge>;
}

export default function AdminSubscriptionPaymentsPage() {
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<string | undefined>(undefined);

  const { data: payments = [], isLoading: loading, error } = useQuery({
    queryKey: ['adminSubscriptionPayments', filter],
    queryFn: () => subscriptionPaymentService.findAllAdmin(filter),
  });

  const reviewMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'approved' | 'rejected' }) =>
      subscriptionPaymentService.review(id, { status }),
    onSuccess: (_data, variables) => {
      const key = variables.status === 'approved' ? 'subscription.admin.approved' : 'subscription.admin.rejected';
      sileo.success({ description: t(key) });
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['adminSubscriptionPayments'] });
    },
  });

  const columns: Column<SubscriptionPayment>[] = [
    {
      field: 'organizationId',
      headerName: t('subscription.admin.field.organization'),
      render: (row) => row.organization?.name ?? `#${row.organizationId}`,
    },
    {
      field: 'planId',
      headerName: t('subscription.admin.field.plan'),
      render: (row) => row.plan?.label ?? `#${row.planId}`,
    },
    { field: 'method', headerName: t('subscription.admin.field.method') },
    {
      field: 'amountUsd',
      headerName: t('subscription.admin.field.amount'),
      render: (row) => `$${row.amountUsd.toFixed(2)}`,
    },
    {
      field: 'status',
      headerName: t('subscription.admin.field.status'),
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      field: 'createdAt',
      headerName: t('subscription.admin.field.createdAt'),
      render: (row) => formatDate(row.createdAt),
    },
    {
      field: 'actions',
      headerName: t('common.actions'),
      render: (row) =>
        row.status === 'pending' ? (
          <div className="flex gap-2">
            <Button size="sm" variant="outline" className="text-success h-7 text-xs" onClick={() => reviewMutation.mutate({ id: row.id, status: 'approved' })}>
              {t('subscription.admin.approve')}
            </Button>
            <Button size="sm" variant="outline" className="text-destructive h-7 text-xs" onClick={() => reviewMutation.mutate({ id: row.id, status: 'rejected' })}>
              {t('subscription.admin.reject')}
            </Button>
          </div>
        ) : null,
    },
  ];

  return (
    <div className="space-y-4">
      {error && <Alert variant="destructive"><AlertDescription>{String(error)}</AlertDescription></Alert>}

      <div className="flex items-center justify-between">
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={() => setFilter(undefined)}>{t('common.refresh')}</Button>
          <Button size="sm" variant="outline" onClick={() => setFilter('pending')}>{t('subscription.admin.filterPending')}</Button>
          <Button size="sm" variant="outline" onClick={() => setFilter(undefined)}>{t('subscription.admin.filterAll')}</Button>
        </div>
      </div>

      <DataTable
        columns={columns}
        rows={payments}
        loading={loading}
        emptyMessage={t('subscription.admin.empty')}
      />
    </div>
  );
}
