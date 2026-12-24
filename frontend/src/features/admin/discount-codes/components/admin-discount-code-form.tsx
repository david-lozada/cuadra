'use client';

import { useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { useI18n } from '@/i18n';
import type {
  DiscountCodeDuration,
  DiscountCodeType,
} from '../models/admin-discount-code.model';
import type { DiscountCodeFormState } from '../lib/discount-code-form';

export function AdminDiscountCodeForm({
  form,
  selected,
  offeredPlans,
  error,
  saving,
  onChange,
  onSave,
}: {
  form: DiscountCodeFormState;
  selected: boolean;
  offeredPlans: Array<{ id: string; label: string }>;
  error: string;
  saving: boolean;
  onChange: (form: DiscountCodeFormState) => void;
  onSave: () => void;
}) {
  const { t } = useI18n();
  const selectedPlanIds = useMemo(() => new Set(form.planIds), [form.planIds]);

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label>{t('admin.discountCodes.field.code')}</Label>
        <Input
          value={form.code}
          disabled={selected}
          onChange={(e) => onChange({ ...form, code: e.target.value.toUpperCase() })}
        />
      </div>
      <div className="space-y-2">
        <Label>{t('admin.discountCodes.field.type')}</Label>
        <Select
          value={form.type}
          onValueChange={(value) =>
            onChange({ ...form, type: value as DiscountCodeType })
          }
        >
          <SelectTrigger aria-label={t('admin.discountCodes.field.type')}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="PERCENTAGE">
              {t('admin.discountCodes.type.PERCENTAGE')}
            </SelectItem>
            <SelectItem value="FIXED_USD">
              {t('admin.discountCodes.type.FIXED_USD')}
            </SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-2">
        <Label>
          {form.type === 'PERCENTAGE'
            ? t('admin.discountCodes.field.percent')
            : t('admin.discountCodes.field.amountUsd')}
        </Label>
        <Input
          type="number"
          min="0"
          step={form.type === 'PERCENTAGE' ? '1' : '0.01'}
          value={form.value}
          onChange={(e) => onChange({ ...form, value: e.target.value })}
        />
      </div>
      <div className="flex items-center gap-2">
        <Switch
          checked={form.monthly}
          onCheckedChange={(checked) => onChange({ ...form, monthly: checked })}
        />
        <Label>{t('billing.monthly')}</Label>
      </div>
      <div className="flex items-center gap-2">
        <Switch
          checked={form.annual}
          onCheckedChange={(checked) => onChange({ ...form, annual: checked })}
        />
        <Label>{t('billing.annualShort')}</Label>
      </div>
      <div className="space-y-2">
        <Label>{t('admin.discountCodes.field.plans')}</Label>
        <div className="space-y-2">
          {offeredPlans.map((plan) => (
            <div key={plan.id} className="flex items-center gap-2">
              <Switch
                checked={selectedPlanIds.has(plan.id)}
                onCheckedChange={(checked) =>
                  onChange({
                    ...form,
                    planIds: checked
                      ? [...form.planIds, plan.id]
                      : form.planIds.filter((id) => id !== plan.id),
                  })
                }
              />
              <Label>{plan.label}</Label>
            </div>
          ))}
          <p className="text-xs text-muted-foreground">
            {t('admin.discountCodes.plansHint')}
          </p>
        </div>
      </div>
      <div className="space-y-2">
        <Label>{t('admin.discountCodes.field.duration')}</Label>
        <Select
          value={form.duration}
          onValueChange={(value) =>
            onChange({ ...form, duration: value as DiscountCodeDuration })
          }
        >
          <SelectTrigger aria-label={t('admin.discountCodes.field.duration')}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ONCE">{t('admin.discountCodes.duration.ONCE')}</SelectItem>
            <SelectItem value="REPEATING">
              {t('admin.discountCodes.duration.REPEATING')}
            </SelectItem>
            <SelectItem value="FOREVER">
              {t('admin.discountCodes.duration.FOREVER')}
            </SelectItem>
          </SelectContent>
        </Select>
      </div>
      {form.duration === 'REPEATING' && (
        <div className="space-y-2">
          <Label>{t('admin.discountCodes.field.durationCycles')}</Label>
          <Input
            type="number"
            min="1"
            value={form.durationCycles}
            onChange={(e) => onChange({ ...form, durationCycles: e.target.value })}
          />
        </div>
      )}
      <div className="space-y-2">
        <Label>{t('admin.discountCodes.field.maxRedemptions')}</Label>
        <Input
          type="number"
          min="1"
          value={form.maxRedemptions}
          onChange={(e) => onChange({ ...form, maxRedemptions: e.target.value })}
        />
      </div>
      <div className="space-y-2">
        <Label>{t('admin.discountCodes.field.maxPerOrg')}</Label>
        <Input
          type="number"
          min="1"
          value={form.maxPerOrg}
          onChange={(e) => onChange({ ...form, maxPerOrg: e.target.value })}
        />
      </div>
      <div className="space-y-2">
        <Label>{t('admin.discountCodes.field.startsAt')}</Label>
        <Input
          type="date"
          value={form.startsAt}
          onChange={(e) => onChange({ ...form, startsAt: e.target.value })}
        />
      </div>
      <div className="space-y-2">
        <Label>{t('admin.discountCodes.field.expiresAt')}</Label>
        <Input
          type="date"
          value={form.expiresAt}
          onChange={(e) => onChange({ ...form, expiresAt: e.target.value })}
        />
      </div>
      <div className="space-y-2">
        <Label>{t('admin.discountCodes.field.note')}</Label>
        <Input
          value={form.note}
          onChange={(e) => onChange({ ...form, note: e.target.value })}
        />
      </div>
      <div className="flex items-center gap-2">
        <Switch
          checked={form.isActive}
          onCheckedChange={(checked) => onChange({ ...form, isActive: checked })}
        />
        <Label>{t('admin.discountCodes.field.isActive')}</Label>
      </div>
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      <Button onClick={onSave} disabled={saving} className="w-full">
        {saving ? t('common.saving') : t('common.save')}
      </Button>
    </div>
  );
}
