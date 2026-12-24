'use client';

import { Copy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Column } from '@/components/ui/data-table';
import { TableActionTooltip } from '@/components/ui/table-action-tooltip';
import { useI18n } from '@/i18n';
import type { AdminDiscountCode } from '../models/admin-discount-code.model';

function formatDiscount(row: AdminDiscountCode): string {
  return row.type === 'PERCENTAGE' ? `${row.value}%` : `$${(row.value / 100).toFixed(2)} USD`;
}

export function useAdminDiscountCodeColumns({
  isMaster,
  onCopy,
  onToggleActive,
  onRedemptions,
  onEdit,
}: {
  isMaster: boolean;
  onCopy: (code: string) => void;
  onToggleActive: (row: AdminDiscountCode, checked: boolean) => void;
  onRedemptions: (row: AdminDiscountCode) => void;
  onEdit: (row: AdminDiscountCode) => void;
}) {
  const { t, tp } = useI18n();

  const columns: Column<AdminDiscountCode>[] = [
    {
      field: 'code',
      headerName: t('admin.discountCodes.field.code'),
      render: (row) => (
        <div className="flex items-center gap-1">
          <span className="font-medium tabular-nums">{row.code}</span>
          <TableActionTooltip label={t('admin.discountCodes.copy')}>
            <Button
              type="button"
              size="icon"
              variant="ghost"
              className="h-7 w-7"
              aria-label={t('admin.discountCodes.copy')}
              onClick={() => onCopy(row.code)}
            >
              <Copy className="h-3.5 w-3.5" />
            </Button>
          </TableActionTooltip>
        </div>
      ),
    },
    {
      field: 'value',
      headerName: t('admin.discountCodes.field.discount'),
      render: (row) => formatDiscount(row),
    },
    {
      field: 'plans',
      headerName: t('admin.discountCodes.field.plans'),
      render: (row) =>
        row.plans.length === 0
          ? t('admin.discountCodes.allPlans')
          : row.plans.map((plan) => plan.label).join(', '),
    },
    {
      field: 'applicableIntervals',
      headerName: t('admin.discountCodes.field.intervals'),
      render: (row) =>
        row.applicableIntervals.length === 0
          ? t('admin.discountCodes.allIntervals')
          : row.applicableIntervals
              .map((interval) =>
                interval === 'annual' ? t('billing.annualShort') : t('billing.monthly'),
              )
              .join(', '),
    },
    {
      field: 'duration',
      headerName: t('admin.discountCodes.field.duration'),
      render: (row) =>
        row.duration === 'REPEATING'
          ? tp('admin.discountCodes.durationRepeating', {
              cycles: String(row.durationCycles ?? 0),
            })
          : t(`admin.discountCodes.duration.${row.duration}`),
    },
    {
      field: 'redeemedCount',
      headerName: t('admin.discountCodes.field.usage'),
      render: (row) =>
        tp('admin.discountCodes.usage', {
          redeemed: String(row.redeemedCount),
          max: row.maxRedemptions == null ? '∞' : String(row.maxRedemptions),
          reserved: String(row.reservedCount),
        }),
    },
    {
      field: 'expiresAt',
      headerName: t('admin.discountCodes.field.expiresAt'),
      render: (row) =>
        row.expiresAt ? new Date(row.expiresAt).toLocaleDateString() : t('common.none'),
    },
    {
      field: 'isActive',
      headerName: t('admin.discountCodes.field.isActive'),
      render: (row) =>
        isMaster ? (
          <Switch
            checked={row.isActive}
            onCheckedChange={(checked) => onToggleActive(row, checked)}
            aria-label={t('admin.discountCodes.field.isActive')}
          />
        ) : row.isActive ? (
          t('common.yes')
        ) : (
          t('common.no')
        ),
    },
    {
      field: 'note',
      headerName: t('admin.discountCodes.field.note'),
      render: (row) => row.note || t('common.none'),
    },
    {
      field: 'actions',
      headerName: t('common.actions'),
      render: (row) => (
        <div className="flex gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-7 text-xs"
            onClick={() => onRedemptions(row)}
          >
            {t('admin.discountCodes.redemptions')}
          </Button>
          {isMaster && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-7 text-xs"
              onClick={() => onEdit(row)}
            >
              {t('common.edit')}
            </Button>
          )}
        </div>
      ),
    },
  ];

  return columns;
}
