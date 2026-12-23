'use client';

import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { DataTable } from '@/components/ui/data-table';
import { SegmentedTabs } from '@/features/reference-crud/components/segmented-tabs';
import { useI18n } from '@/i18n';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { subscriptionPaymentService } from '@/features/billing/services/subscription-payment.service';
import type {
  AdminSubscriptionPaymentFilters,
  SubscriptionPayment,
} from '@/features/billing/models/subscription-payment.model';
import { sileo } from 'sileo';
import { toastUserFacingApiError } from '@/lib/api/user-facing-api-error';
import {
  SubscriptionPaymentHistoryFilters,
  type HistoryFilters,
} from './subscription-payment-history-filters';
import { SubscriptionPaymentReviewDialogs } from './subscription-payment-review-dialogs';
import { useAdminSubscriptionPaymentColumns } from './admin-subscription-payment-columns';

type AdminTab = 'pending' | 'history';

const EMPTY_HISTORY_FILTERS: HistoryFilters = {
  status: 'all',
  planSlug: 'all',
  dateFrom: '',
  dateTo: '',
};

export default function AdminSubscriptionPaymentsPage() {
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<AdminTab>('pending');
  const [historyFilters, setHistoryFilters] = useState<HistoryFilters>(EMPTY_HISTORY_FILTERS);
  const [approveTarget, setApproveTarget] = useState<SubscriptionPayment | null>(null);
  const [rejectTarget, setRejectTarget] = useState<SubscriptionPayment | null>(null);
  const [rejectNotes, setRejectNotes] = useState('');
  const [proofError, setProofError] = useState<string | null>(null);
  const [invoiceError, setInvoiceError] = useState<string | null>(null);
  const [downloadingInvoiceId, setDownloadingInvoiceId] = useState<string | null>(null);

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

  const { pendingColumns, historyColumns } = useAdminSubscriptionPaymentColumns({
    downloadingInvoiceId,
    onProofError: setProofError,
    onInvoiceError: setInvoiceError,
    onDownloadingInvoiceId: setDownloadingInvoiceId,
    onApprove: setApproveTarget,
    onReject: (row) => {
      setRejectNotes('');
      setRejectTarget(row);
    },
  });

  return (
    <div className="space-y-4">
      {error && <Alert variant="destructive"><AlertDescription>{String(error)}</AlertDescription></Alert>}
      {proofError && <Alert variant="destructive"><AlertDescription>{proofError}</AlertDescription></Alert>}
      {invoiceError && <Alert variant="destructive"><AlertDescription>{invoiceError}</AlertDescription></Alert>}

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
