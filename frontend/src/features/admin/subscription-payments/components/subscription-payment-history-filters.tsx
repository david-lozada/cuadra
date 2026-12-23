'use client';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useI18n } from '@/i18n';
import type { SubscriptionPlan } from '@/features/billing/models/subscription-payment.model';

export type HistoryStatus = 'all' | 'pending' | 'approved' | 'rejected';

export type HistoryFilters = {
  status: HistoryStatus;
  planSlug: string;
  dateFrom: string;
  dateTo: string;
};

export function SubscriptionPaymentHistoryFilters({
  filters,
  plans,
  onChange,
  onClear,
}: {
  filters: HistoryFilters;
  plans: SubscriptionPlan[];
  onChange: (next: HistoryFilters) => void;
  onClear: () => void;
}) {
  const { t } = useI18n();
  const hasActiveFilters =
    filters.status !== 'all' ||
    filters.planSlug !== 'all' ||
    Boolean(filters.dateFrom) ||
    Boolean(filters.dateTo);

  return (
    <div className="flex flex-wrap items-end gap-3">
      <div className="space-y-1">
        <Label htmlFor="history-status">{t('subscription.admin.filter.status')}</Label>
        <Select
          value={filters.status}
          onValueChange={(value) => onChange({ ...filters, status: value as HistoryStatus })}
        >
          <SelectTrigger id="history-status" className="w-40" aria-label={t('subscription.admin.filter.status')}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('subscription.admin.filterAll')}</SelectItem>
            <SelectItem value="pending">{t('subscription.payment.status.pending')}</SelectItem>
            <SelectItem value="approved">{t('subscription.payment.status.approved')}</SelectItem>
            <SelectItem value="rejected">{t('subscription.payment.status.rejected')}</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1">
        <Label htmlFor="history-plan">{t('subscription.admin.filter.plan')}</Label>
        <Select
          value={filters.planSlug}
          onValueChange={(value) => onChange({ ...filters, planSlug: value })}
        >
          <SelectTrigger id="history-plan" className="w-44" aria-label={t('subscription.admin.filter.plan')}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('subscription.admin.filterAll')}</SelectItem>
            {plans.map((plan) => (
              <SelectItem key={plan.id} value={plan.name}>
                {plan.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1">
        <Label htmlFor="history-date-from">{t('subscription.admin.filter.dateFrom')}</Label>
        <Input
          id="history-date-from"
          type="date"
          className="w-40"
          value={filters.dateFrom}
          onChange={(e) => onChange({ ...filters, dateFrom: e.target.value })}
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor="history-date-to">{t('subscription.admin.filter.dateTo')}</Label>
        <Input
          id="history-date-to"
          type="date"
          className="w-40"
          value={filters.dateTo}
          onChange={(e) => onChange({ ...filters, dateTo: e.target.value })}
        />
      </div>
      <Button size="sm" variant="outline" onClick={onClear} disabled={!hasActiveFilters}>
        {t('subscription.admin.clearFilters')}
      </Button>
    </div>
  );
}
