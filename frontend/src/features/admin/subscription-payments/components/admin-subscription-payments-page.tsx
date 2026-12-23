'use client';

import { useState } from 'react';
import { Eye, FileDown } from 'lucide-react';
import { TableActionTooltip } from '@/components/ui/table-action-tooltip';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { DataTable, Column } from '@/components/ui/data-table';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { useI18n } from '@/i18n';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { subscriptionPaymentService } from '@/features/billing/services/subscription-payment.service';
import type { SubscriptionPayment } from '@/features/billing/models/subscription-payment.model';
import { sileo } from 'sileo';
import { getBankName } from '@/lib/venezuela-banks';
import { openAdminSubscriptionProof } from '@/lib/api/proof';
import { downloadSubscriptionInvoicePdf } from '@/lib/api/invoice-pdf';

function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleDateString();
}

function StatusBadge({ status }: { status: SubscriptionPayment['status'] }) {
  const { t } = useI18n();
  const colors: Record<string, string> = {
    pending: 'bg-warning-surface text-warning',
    approved: 'bg-success-surface text-success',
    rejected: 'bg-danger-surface text-destructive',
  };
  return (
    <Badge variant="outline" className={colors[status] ?? ''}>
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

export default function AdminSubscriptionPaymentsPage() {
  const { t, tp } = useI18n();
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<string | undefined>(undefined);
  const [approveTarget, setApproveTarget] = useState<SubscriptionPayment | null>(null);
  const [rejectTarget, setRejectTarget] = useState<SubscriptionPayment | null>(null);
  const [rejectNotes, setRejectNotes] = useState('');
  const [proofError, setProofError] = useState<string | null>(null);
  const [invoiceError, setInvoiceError] = useState<string | null>(null);
  const [downloadingInvoiceId, setDownloadingInvoiceId] = useState<string | null>(null);

  const { data: payments = [], isLoading: loading, error, refetch } = useQuery({
    queryKey: ['adminSubscriptionPayments', filter],
    queryFn: () => subscriptionPaymentService.findAllAdmin(filter),
  });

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
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['adminSubscriptionPayments'] });
    },
  });

  const columns: Column<SubscriptionPayment>[] = [
    {
      field: 'organizationId',
      headerName: t('subscription.admin.field.organization'),
      render: (row) => (
        <div className="space-y-0.5">
          <p>{row.organization?.name ?? `#${row.organizationId}`}</p>
          {row.organization?.taxId && (
            <p className="text-xs text-muted-foreground">{row.organization.taxId}</p>
          )}
          {row.organization?.fiscalName && (
            <p className="text-xs text-muted-foreground">{row.organization.fiscalName}</p>
          )}
        </div>
      ),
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
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="h-7 text-xs"
            onClick={() => {
              setProofError(null);
              void openAdminSubscriptionProof(row.id).catch(() => {
                setProofError(t('common.error.openProof'));
              });
            }}
          >
            <Eye className="mr-1 h-3.5 w-3.5" />
            {t('subscription.admin.viewProof')}
          </Button>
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
      field: 'invoice',
      headerName: t('subscription.admin.field.invoice'),
      render: (row) =>
        row.invoice ? (
          <div className="flex items-center gap-1">
            <span className="text-xs tabular-nums">{row.invoice.invoiceNumber}</span>
            <TableActionTooltip label={t('billing.invoice.download')}>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                className="h-7 w-7"
                disabled={downloadingInvoiceId === row.invoice.id}
                aria-label={t('billing.invoice.download')}
                onClick={() => {
                  setInvoiceError(null);
                  setDownloadingInvoiceId(row.invoice!.id);
                  void downloadSubscriptionInvoicePdf(
                    row.invoice!.id,
                    row.invoice!.invoiceNumber,
                    { admin: true },
                  )
                    .catch(() => {
                      setInvoiceError(t('billing.invoice.error.download'));
                    })
                    .finally(() => setDownloadingInvoiceId(null));
                }}
              >
                <FileDown className="h-3.5 w-3.5" />
              </Button>
            </TableActionTooltip>
          </div>
        ) : (
          t('common.none')
        ),
    },
    {
      field: 'createdAt',
      headerName: t('subscription.admin.field.createdAt'),
      render: (row) => formatDate(row.createdAt),
    },
    {
      field: 'notes',
      headerName: t('subscription.admin.field.notes'),
      render: (row) => row.notes || t('common.none'),
    },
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

  return (
    <div className="space-y-4">
      {error && <Alert variant="destructive"><AlertDescription>{String(error)}</AlertDescription></Alert>}
      {proofError && <Alert variant="destructive"><AlertDescription>{proofError}</AlertDescription></Alert>}
      {invoiceError && <Alert variant="destructive"><AlertDescription>{invoiceError}</AlertDescription></Alert>}

      <div className="flex items-center justify-between">
        <div className="flex gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              void refetch();
            }}
          >
            {t('common.refresh')}
          </Button>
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

      <Dialog open={Boolean(approveTarget)} onOpenChange={(open) => !open && setApproveTarget(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t('subscription.admin.approveTitle')}</DialogTitle>
            <DialogDescription>
              {approveTarget
                ? tp('subscription.admin.approveMessage', {
                    organization: approveTarget.organization?.name ?? '',
                    plan: approveTarget.plan?.label ?? '',
                    interval: intervalLabel(approveTarget.billingInterval, t),
                    amount: Number(approveTarget.amountUsd).toFixed(2),
                  })
                : ''}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setApproveTarget(null)} disabled={reviewMutation.isPending}>
              {t('common.cancel')}
            </Button>
            <Button
              onClick={() => {
                if (!approveTarget) return;
                reviewMutation.mutate({ id: approveTarget.id, status: 'approved' });
              }}
              disabled={reviewMutation.isPending}
            >
              {reviewMutation.isPending ? t('common.processing') : t('subscription.admin.approve')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(rejectTarget)} onOpenChange={(open) => !open && setRejectTarget(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t('subscription.admin.rejectTitle')}</DialogTitle>
            <DialogDescription>{t('subscription.admin.rejectMessage')}</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="reject-notes">{t('subscription.admin.rejectReason')}</Label>
            <textarea
              id="reject-notes"
              className="min-h-24 w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm"
              value={rejectNotes}
              onChange={(e) => setRejectNotes(e.target.value)}
              placeholder={t('subscription.admin.rejectReasonPlaceholder')}
            />
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setRejectTarget(null)} disabled={reviewMutation.isPending}>
              {t('common.cancel')}
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (!rejectTarget) return;
                reviewMutation.mutate({
                  id: rejectTarget.id,
                  status: 'rejected',
                  notes: rejectNotes.trim() || undefined,
                });
              }}
              disabled={reviewMutation.isPending}
            >
              {reviewMutation.isPending ? t('common.processing') : t('subscription.admin.reject')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
