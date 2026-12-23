'use client';

import { useMemo, useState } from 'react';
import { Eye } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { DataTable, Column } from '@/components/ui/data-table';
import { TableActionTooltip } from '@/components/ui/table-action-tooltip';
import { SegmentedTabs } from '@/features/reference-crud/components/segmented-tabs';
import { useI18n } from '@/i18n';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { subscriptionPaymentService } from '@/features/billing/services/subscription-payment.service';
import type {
  AdminSubscriptionPaymentFilters,
  SubscriptionPayment,
} from '@/features/billing/models/subscription-payment.model';
import { sileo } from 'sileo';
import { getBankName } from '@/lib/venezuela-banks';
import { openAdminSubscriptionProof } from '@/lib/api/proof';
import { toastUserFacingApiError } from '@/lib/api/user-facing-api-error';
import {
  SubscriptionPaymentHistoryFilters,
  type HistoryFilters,
} from './subscription-payment-history-filters';
import { SubscriptionPaymentReviewDialogs } from './subscription-payment-review-dialogs';

type AdminTab = 'pending' | 'history';

const EMPTY_HISTORY_FILTERS: HistoryFilters = {
  status: 'all',
  planSlug: 'all',
  dateFrom: '',
  dateTo: '',
};

const STATUS_BADGE_CLASS: Record<string, string> = {
  pending: 'bg-warning-surface text-warning',
  approved: 'bg-success-surface text-success',
  rejected: 'bg-danger-surface text-destructive',
};

function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleDateString();
}

function StatusBadge({ status }: { status: SubscriptionPayment['status'] }) {
  const { t } = useI18n();
  return (
    <Badge variant="outline" className={STATUS_BADGE_CLASS[status] ?? ''}>
      {t(`subscription.payment.status.${status}`)}
    </Badge>
  );
}

function methodLabel(method: SubscriptionPayment['method'], t: (key: string) => string) {
  return method === 'pago_movil'
    ? t('subscription.payment.pagoMovil')
    : t('subscription.payment.cashUsd');
}

function intervalLabel(interval: string | undefined, t: (key: string) => string) {
  return interval === 'annual' ? t('billing.annualShort') : t('billing.monthly');
}

function reviewerName(row: SubscriptionPayment, noneLabel: string) {
  if (!row.reviewer) return noneLabel;
  return `${row.reviewer.firstName} ${row.reviewer.lastName}`.trim() || noneLabel;
}

export default function AdminSubscriptionPaymentsPage() {
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<AdminTab>('pending');
  const [historyFilters, setHistoryFilters] = useState<HistoryFilters>(EMPTY_HISTORY_FILTERS);
  const [approveTarget, setApproveTarget] = useState<SubscriptionPayment | null>(null);
  const [rejectTarget, setRejectTarget] = useState<SubscriptionPayment | null>(null);
  const [rejectNotes, setRejectNotes] = useState('');
  const [proofError, setProofError] = useState<string | null>(null);

  const pendingQuery = useQuery({
    queryKey: ['adminSubscriptionPayments', 'pending'],
    queryFn: () => subscriptionPaymentService.findAllAdmin({ status: 'pending' }),
  });

  const historyParams = useMemo<AdminSubscriptionPaymentFilters>(() => {
    const params: AdminSubscriptionPaymentFilters = {};
    if (historyFilters.status !== 'all') params.status = historyFilters.status;
    if (historyFilters.planSlug !== 'all') params.planSlug = historyFilters.planSlug;
    if (historyFilters.dateFrom) params.dateFrom = historyFilters.dateFrom;
    if (historyFilters.dateTo) params.dateTo = historyFilters.dateTo;
    return params;
  }, [historyFilters]);

  const historyQuery = useQuery({
    queryKey: ['adminSubscriptionPayments', 'history', historyParams],
    queryFn: () => subscriptionPaymentService.findAllAdmin(historyParams),
    enabled: tab === 'history',
  });

  const plansQuery = useQuery({
    queryKey: ['adminPlansForSubscriptionHistory'],
    queryFn: () => subscriptionPaymentService.listAdminPlans(),
    enabled: tab === 'history',
  });

  const payments = tab === 'pending' ? (pendingQuery.data ?? []) : (historyQuery.data ?? []);
  const loading = tab === 'pending' ? pendingQuery.isLoading : historyQuery.isLoading;
  const error = tab === 'pending' ? pendingQuery.error : historyQuery.error;
  const pendingCount = pendingQuery.data?.length ?? 0;

  const reviewMutation = useMutation({
    mutationFn: ({
      id,
      status,
      notes,
    }: {
      id: string;
      status: 'approved' | 'rejected';
      notes?: string;
    }) => subscriptionPaymentService.review(id, { status, notes }),
    onSuccess: (_data, variables) => {
      const key = variables.status === 'approved' ? 'subscription.admin.approved' : 'subscription.admin.rejected';
      sileo.success({ description: t(key) });
      setApproveTarget(null);
      setRejectTarget(null);
      setRejectNotes('');
    },
    onError: (err) => {
      toastUserFacingApiError(err, t('subscription.admin.error.review'));
      setApproveTarget(null);
      setRejectTarget(null);
      setRejectNotes('');
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['adminSubscriptionPayments'] });
    },
  });

  const refresh = () => {
    void pendingQuery.refetch();
    if (tab === 'history') void historyQuery.refetch();
  };

  const sharedColumns: Column<SubscriptionPayment>[] = [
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
    {
      field: 'billingInterval',
      headerName: t('subscription.admin.field.interval'),
      render: (row) => intervalLabel(row.billingInterval, t),
    },
    {
      field: 'method',
      headerName: t('subscription.admin.field.method'),
      render: (row) => methodLabel(row.method, t),
    },
    {
      field: 'amountUsd',
      headerName: t('subscription.admin.field.amount'),
      render: (row) => `$${Number(row.amountUsd).toFixed(2)}`,
    },
    {
      field: 'bankId',
      headerName: t('subscription.admin.field.payer'),
      render: (row) => {
        if (row.method !== 'pago_movil') return t('common.none');
        const bank = row.bankId ? `${getBankName(row.bankId)} (${row.bankId})` : t('common.none');
        return (
          <div className="text-xs space-y-0.5">
            <p>{bank}</p>
            {row.phoneNumber && <p>{row.phoneNumber}</p>}
            {row.reference && <p>{t('subscription.payment.reference')}: {row.reference}</p>}
          </div>
        );
      },
    },
    {
      field: 'proofImage',
      headerName: t('subscription.admin.field.proof'),
      render: (row) =>
        row.proofImage ? (
          <TableActionTooltip label={t('subscription.admin.viewProof')}>
            <Button
              type="button"
              size="icon"
              variant="ghost"
              className="h-7 w-7"
              aria-label={t('subscription.admin.viewProof')}
              onClick={() => {
                setProofError(null);
                void openAdminSubscriptionProof(row.id).catch(() => {
                  setProofError(t('common.error.openProof'));
                });
              }}
            >
              <Eye className="h-3.5 w-3.5" />
            </Button>
          </TableActionTooltip>
        ) : (
          t('common.none')
        ),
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
  ];

  const pendingColumns: Column<SubscriptionPayment>[] = [
    ...sharedColumns,
    {
      field: 'actions',
      headerName: t('common.actions'),
      render: (row) =>
        row.status === 'pending' ? (
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="outline"
              className="text-success h-7 text-xs"
              onClick={() => setApproveTarget(row)}
            >
              {t('subscription.admin.approve')}
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="text-destructive h-7 text-xs"
              onClick={() => {
                setRejectNotes('');
                setRejectTarget(row);
              }}
            >
              {t('subscription.admin.reject')}
            </Button>
          </div>
        ) : null,
    },
  ];

  const historyColumns: Column<SubscriptionPayment>[] = [
    ...sharedColumns,
    {
      field: 'reviewer',
      headerName: t('subscription.admin.field.reviewer'),
      render: (row) => reviewerName(row, t('common.none')),
    },
    {
      field: 'reviewedAt',
      headerName: t('subscription.admin.field.reviewedAt'),
      render: (row) => (row.reviewedAt ? formatDate(row.reviewedAt) : t('common.none')),
    },
    {
      field: 'notes',
      headerName: t('subscription.admin.field.rejectionReason'),
      render: (row) =>
        row.status === 'rejected' && row.notes ? row.notes : t('common.none'),
    },
  ];

  return (
    <div className="space-y-4">
      {error && <Alert variant="destructive"><AlertDescription>{String(error)}</AlertDescription></Alert>}
      {proofError && <Alert variant="destructive"><AlertDescription>{proofError}</AlertDescription></Alert>}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedTabs
          value={tab}
          onChange={setTab}
          options={[
            {
              value: 'pending',
              label:
                pendingCount > 0
                  ? `${t('subscription.admin.tabPending')} (${pendingCount})`
                  : t('subscription.admin.tabPending'),
            },
            { value: 'history', label: t('subscription.admin.tabHistory') },
          ]}
        />
        <Button size="sm" variant="outline" onClick={refresh}>
          {t('common.refresh')}
        </Button>
      </div>

      {tab === 'history' && (
        <SubscriptionPaymentHistoryFilters
          filters={historyFilters}
          plans={plansQuery.data ?? []}
          onChange={setHistoryFilters}
          onClear={() => setHistoryFilters(EMPTY_HISTORY_FILTERS)}
        />
      )}

      <DataTable
        columns={tab === 'pending' ? pendingColumns : historyColumns}
        rows={payments}
        loading={loading}
        emptyMessage={
          tab === 'pending'
            ? t('subscription.admin.emptyPending')
            : t('subscription.admin.emptyHistory')
        }
      />

      <SubscriptionPaymentReviewDialogs
        approveTarget={approveTarget}
        rejectTarget={rejectTarget}
        rejectNotes={rejectNotes}
        pending={reviewMutation.isPending}
        onApproveClose={() => setApproveTarget(null)}
        onRejectClose={() => setRejectTarget(null)}
        onRejectNotesChange={setRejectNotes}
        onApprove={() => {
          if (!approveTarget) return;
          reviewMutation.mutate({ id: approveTarget.id, status: 'approved' });
        }}
        onReject={() => {
          if (!rejectTarget) return;
          reviewMutation.mutate({
            id: rejectTarget.id,
            status: 'rejected',
            notes: rejectNotes.trim() || undefined,
          });
        }}
      />
    </div>
  );
}
