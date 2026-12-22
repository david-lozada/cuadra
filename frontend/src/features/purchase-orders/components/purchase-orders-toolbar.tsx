'use client';

import { Calendar, Download, Plus, Search, Truck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { RoleGuard } from '@/components/ui/role-guard';
import { usePlanLevel } from '@/hooks/use-plan-level';
import { DirectoryFilterChip } from '@/features/directory/components/directory-filter-chip';
import { useI18n } from '@/i18n';
import { PurchaseOrderStatus } from '../models/purchase-order.model';
import { monthLabel, type PurchaseOrderStatusFilter } from '../lib/purchase-order-view';

interface PurchaseOrdersToolbarProps {
  search: string;
  status: PurchaseOrderStatusFilter;
  supplierId: string;
  monthKey: string;
  suppliers: { id: string; companyName: string }[];
  months: string[];
  counts: Record<PurchaseOrderStatusFilter, number>;
  bcvRate: number;
  onSearch: (value: string) => void;
  onStatus: (value: PurchaseOrderStatusFilter) => void;
  onSupplier: (value: string) => void;
  onMonth: (value: string) => void;
  onExport: () => void;
  onCreate: () => void;
}

export function PurchaseOrdersToolbar({
  search,
  status,
  supplierId,
  monthKey,
  suppliers,
  months,
  counts,
  bcvRate,
  onSearch,
  onStatus,
  onSupplier,
  onMonth,
  onExport,
  onCreate,
}: PurchaseOrdersToolbarProps) {
  const { t, tp, locale } = useI18n();
  const canWriteByPlan = usePlanLevel('professional');
  const rateLabel =
    bcvRate > 0
      ? bcvRate.toLocaleString(locale === 'en' ? 'en-US' : 'es-VE', {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })
      : '—';

  return (
    <>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <p className="text-sm text-muted-foreground">{tp('purchaseOrders.subtitle', { rate: rateLabel })}</p>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={onExport}>
            <Download className="h-3.5 w-3.5" />
            {t('purchaseOrders.export')}
          </Button>
          {canWriteByPlan && (
            <RoleGuard minLevel={60}>
              <Button onClick={onCreate} data-testid="create-btn">
                <Plus className="h-3.5 w-3.5" />
                {t('purchaseOrders.new')}
              </Button>
            </RoleGuard>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-2 xl:flex-row xl:items-center">
        <div className="relative w-full xl:w-[250px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="pl-9"
            value={search}
            onChange={(e) => onSearch(e.target.value)}
            placeholder={t('purchaseOrders.searchPlaceholder')}
            aria-label={t('common.search')}
            data-testid="search-input"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <DirectoryFilterChip active={status === 'all'} onClick={() => onStatus('all')} label={t('purchaseOrders.filter.all')} count={counts.all} />
          <DirectoryFilterChip active={status === PurchaseOrderStatus.DRAFT} onClick={() => onStatus(PurchaseOrderStatus.DRAFT)} label={t('purchaseOrders.status.draft')} count={counts.DRAFT} />
          <DirectoryFilterChip active={status === PurchaseOrderStatus.ISSUED} onClick={() => onStatus(PurchaseOrderStatus.ISSUED)} label={t('purchaseOrders.status.issued')} count={counts.ISSUED} />
          <DirectoryFilterChip active={status === PurchaseOrderStatus.RECEIVED} onClick={() => onStatus(PurchaseOrderStatus.RECEIVED)} label={t('purchaseOrders.status.received')} count={counts.RECEIVED} />
          <DirectoryFilterChip active={status === PurchaseOrderStatus.ANNULLED} onClick={() => onStatus(PurchaseOrderStatus.ANNULLED)} label={t('purchaseOrders.status.annulled')} count={counts.ANNULLED} />
        </div>
        <div className="flex flex-wrap gap-2 xl:ml-auto">
          <Select value={supplierId} onValueChange={onSupplier}>
            <SelectTrigger className="h-8 min-w-[180px]" aria-label={t('purchaseOrders.field.supplier')}>
              <Truck className="h-3.5 w-3.5 text-muted-foreground" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t('purchaseOrders.supplierAll')}</SelectItem>
              {suppliers.map((supplier) => (
                <SelectItem key={supplier.id} value={supplier.id}>
                  {supplier.companyName}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={monthKey} onValueChange={onMonth}>
            <SelectTrigger className="h-8 min-w-[170px]" aria-label={t('purchaseOrders.field.date')}>
              <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t('purchaseOrders.monthAll')}</SelectItem>
              {months.map((month) => (
                <SelectItem key={month} value={month}>
                  {monthLabel(month, locale)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
    </>
  );
}
