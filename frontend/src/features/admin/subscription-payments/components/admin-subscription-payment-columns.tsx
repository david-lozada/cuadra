'use client';

import { Eye, FileDown } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Column } from '@/components/ui/data-table';
import { TableActionTooltip } from '@/components/ui/table-action-tooltip';
import { useI18n } from '@/i18n';
import type { SubscriptionPayment } from '@/features/billing/models/subscription-payment.model';
import { getBankName } from '@/lib/venezuela-banks';
import { openAdminSubscriptionProof } from '@/lib/api/proof';
import { downloadSubscriptionInvoicePdf } from '@/lib/api/invoice-pdf';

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
  if (method === 'pago_movil') return t('subscription.payment.pagoMovil');
  if (method === 'courtesy') return t('subscription.payment.courtesy');
  return t('subscription.payment.cashUsd');
}

function intervalLabel(interval: string | undefined, t: (key: string) => string) {
  return interval === 'annual' ? t('billing.annualShort') : t('billing.monthly');
}

function reviewerName(row: SubscriptionPayment, noneLabel: string) {
  if (!row.reviewer) return noneLabel;
  return `${row.reviewer.firstName} ${row.reviewer.lastName}`.trim() || noneLabel;
}

export function useAdminSubscriptionPaymentColumns({
  downloadingInvoiceId,
  onProofError,
  onInvoiceError,
  onDownloadingInvoiceId,
  onApprove,
  onReject,
}: {
  downloadingInvoiceId: string | null;
  onProofError: (message: string | null) => void;
  onInvoiceError: (message: string | null) => void;
  onDownloadingInvoiceId: (id: string | null) => void;
  onApprove: (row: SubscriptionPayment) => void;
  onReject: (row: SubscriptionPayment) => void;
}) {
  const { t } = useI18n();

  const sharedColumns: Column<SubscriptionPayment>[] = [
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
      render: (row) => (
        <div className="space-y-0.5">
          <p className="tabular-nums">${Number(row.amountUsd).toFixed(2)}</p>
          {row.discountCodeSnapshot && (
            <p className="text-xs text-muted-foreground">
              {row.discountCodeSnapshot}
              {row.originalAmountUsd != null
                ? ` · $${Number(row.originalAmountUsd).toFixed(2)} → $${Number(row.amountUsd).toFixed(2)}`
                : ''}
            </p>
          )}
        </div>
      ),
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
                onProofError(null);
                void openAdminSubscriptionProof(row.id).catch(() => {
                  onProofError(t('common.error.openProof'));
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
                  onInvoiceError(null);
                  onDownloadingInvoiceId(row.invoice!.id);
                  void downloadSubscriptionInvoicePdf(
                    row.invoice!.id,
                    row.invoice!.invoiceNumber,
                    { admin: true },
                  )
                    .catch(() => {
                      onInvoiceError(t('billing.invoice.error.download'));
                    })
                    .finally(() => onDownloadingInvoiceId(null));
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
              onClick={() => onApprove(row)}
            >
              {t('subscription.admin.approve')}
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="text-destructive h-7 text-xs"
              onClick={() => onReject(row)}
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

  return { pendingColumns, historyColumns };
}
