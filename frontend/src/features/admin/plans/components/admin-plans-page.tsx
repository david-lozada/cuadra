'use client';

import { useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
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
import { DataTable, Column } from '@/components/ui/data-table';
import { SlideForm } from '@/components/ui/slide-form';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useAdminPlans } from '@/features/admin/plans/hooks/use-admin-plans';
import { AdminPlan, CreateAdminPlanRequest } from '@/features/admin/plans/models/admin-plan.model';
import {
  PLAN_CURRENCIES,
  PLAN_FEATURE_KEYS,
  centsToDollarInput,
  dollarInputToCents,
  formatPlanAmount,
  serializePlanFeatures,
  splitPlanFeatures,
  translateOrFallback,
} from '@/features/admin/plans/lib/plan-form';
import { useI18n } from '@/i18n';
import { sileo } from 'sileo';
import { userFacingApiError } from '@/lib/api/user-facing-api-error';
import { useAuth } from '@/providers/auth-provider';
import { isMasterRole } from '@/lib/auth/roles';

interface PlanFormState {
  name: string;
  label: string;
  amountUsd: string;
  annualAmountUsd: string;
  currency: string;
  interval: string;
  features: string[];
  maxUsers: number;
  maxCashRegisters: string;
  isActive: boolean;
}

const EMPTY_FORM: PlanFormState = {
  name: '',
  label: '',
  amountUsd: '0.00',
  annualAmountUsd: '0.00',
  currency: 'usd',
  interval: 'monthly',
  features: [],
  maxUsers: 5,
  maxCashRegisters: '1',
  isActive: true,
};

export default function AdminPlansPage() {
  const { items: plansData, isLoading: loading, create, update, remove } = useAdminPlans();
  const { t, tp } = useI18n();
  const { systemRoleSlug } = useAuth();
  const isMaster = isMasterRole(systemRoleSlug);
  const [formOpen, setFormOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<AdminPlan | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminPlan | null>(null);
  const [formData, setFormData] = useState<PlanFormState>(EMPTY_FORM);
  const [error, setError] = useState('');

  const currencyLabel = (currency: string) =>
    translateOrFallback(t, `admin.plans.currency.${currency}`, currency.toUpperCase());
  const intervalLabel = (interval: string) =>
    translateOrFallback(t, `admin.plans.interval.${interval}`, interval);

  const intervalOptions = useMemo(() => {
    const options = ['monthly', 'annual', 'lifetime'];
    if (formData.interval && !options.includes(formData.interval)) {
      options.unshift(formData.interval);
    }
    return options;
  }, [formData.interval]);

  const featureOptions = useMemo(() => {
    const extras = formData.features.filter(
      (feature) => !PLAN_FEATURE_KEYS.includes(feature as (typeof PLAN_FEATURE_KEYS)[number]),
    );
    return [...PLAN_FEATURE_KEYS, ...extras];
  }, [formData.features]);

  const columns: Column<AdminPlan>[] = [
    { field: 'name', headerName: t('admin.plans.field.name') },
    { field: 'label', headerName: t('admin.plans.field.label') },
    {
      field: 'amount',
      headerName: t('admin.plans.field.amount'),
      render: (row) => formatPlanAmount(row.amount, row.currency),
    },
    {
      field: 'annualAmount',
      headerName: t('admin.plans.field.annualAmount'),
      render: (row) => formatPlanAmount(row.annualAmount ?? 0, row.currency),
    },
    {
      field: 'currency',
      headerName: t('admin.plans.field.currency'),
      render: (row) => currencyLabel(row.currency),
    },
    {
      field: 'interval',
      headerName: t('admin.plans.field.interval'),
      render: (row) => intervalLabel(row.interval),
    },
    { field: 'maxUsers', headerName: t('admin.plans.field.maxUsers') },
    {
      field: 'maxCashRegisters',
      headerName: t('admin.plans.field.maxCashRegisters'),
      render: (row) =>
        row.maxCashRegisters == null
          ? t('admin.plans.field.unlimited')
          : String(row.maxCashRegisters),
    },
    {
      field: 'isActive',
      render: (row) => (row.isActive ? t('common.yes') : t('common.no')),
      headerName: t('admin.plans.field.isActive'),
    },
  ];

  const openCreate = () => {
    setSelectedPlan(null);
    setError('');
    setFormData(EMPTY_FORM);
    setFormOpen(true);
  };

  const openEdit = (plan: AdminPlan) => {
    const split = splitPlanFeatures(plan.features);
    setSelectedPlan(plan);
    setError('');
    setFormData({
      name: plan.name,
      label: plan.label,
      amountUsd: centsToDollarInput(plan.amount),
      annualAmountUsd: centsToDollarInput(plan.annualAmount ?? 0),
      currency: plan.currency,
      interval: plan.interval,
      features: [...split.known, ...split.unknown],
      maxUsers: plan.maxUsers,
      maxCashRegisters:
        plan.maxCashRegisters == null ? '' : String(plan.maxCashRegisters),
      isActive: plan.isActive,
    });
    setFormOpen(true);
  };

  const toRequest = (): CreateAdminPlanRequest => ({
    name: formData.name,
    label: formData.label,
    amount: dollarInputToCents(formData.amountUsd),
    annualAmount: dollarInputToCents(formData.annualAmountUsd),
    currency: formData.currency,
    interval: formData.interval,
    features: serializePlanFeatures(formData.features),
    maxUsers: formData.maxUsers,
    maxCashRegisters:
      formData.maxCashRegisters.trim() === ''
        ? null
        : Number(formData.maxCashRegisters),
    isActive: formData.isActive,
  });

  const handleSave = () => {
    setError('');
    setFormOpen(false);
    const payload = toRequest();
    if (selectedPlan) {
      update.mutate(
        { id: selectedPlan.id, data: payload },
        {
          onSuccess: () => sileo.success({ description: t('admin.plans.updated') }),
          onError: (err) => { setError(userFacingApiError(err, t('admin.plans.error.save'))); setFormOpen(true); },
        },
      );
    } else {
      create.mutate(payload, {
        onSuccess: () => sileo.success({ description: t('admin.plans.created') }),
        onError: (err) => { setError(userFacingApiError(err, t('admin.plans.error.save'))); setFormOpen(true); },
      });
    }
  };

  const handleDelete = () => {
    if (!deleteTarget) return;
    const targetId = deleteTarget.id;
    setDeleteOpen(false);
    setDeleteTarget(null);
    remove.mutate(targetId, {
      onSuccess: () => sileo.success({ description: t('admin.plans.deleted') }),
      onError: (err) => { setError(userFacingApiError(err, t('admin.plans.error.delete'))); setDeleteOpen(true); },
    });
  };

  const toggleFeature = (feature: string, checked: boolean) => {
    setFormData((current) => ({
      ...current,
      features: checked
        ? [...current.features, feature]
        : current.features.filter((item) => item !== feature),
    }));
  };

  return (
    <SlideForm
      open={formOpen}
      title={selectedPlan ? t('admin.plans.edit') : t('admin.plans.new')}
      onClose={() => setFormOpen(false)}
      panel={
        <div className="space-y-4">
          <div className="space-y-2">
            <Label>{t('admin.plans.field.name')}</Label>
            <Input value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} required />
          </div>
          <div className="space-y-2">
            <Label>{t('admin.plans.field.label')}</Label>
            <Input value={formData.label} onChange={(e) => setFormData({ ...formData, label: e.target.value })} required />
          </div>
          <div className="space-y-2">
            <Label>{t('admin.plans.field.amount')}</Label>
            <Input
              type="number"
              min="0"
              step="0.01"
              inputMode="decimal"
              value={formData.amountUsd}
              onChange={(e) => setFormData({ ...formData, amountUsd: e.target.value })}
              required
            />
          </div>
          <div className="space-y-2">
            <Label>{t('admin.plans.field.annualAmount')}</Label>
            <Input
              type="number"
              min="0"
              step="0.01"
              inputMode="decimal"
              value={formData.annualAmountUsd}
              onChange={(e) => setFormData({ ...formData, annualAmountUsd: e.target.value })}
            />
          </div>
          <div className="space-y-2">
            <Label>{t('admin.plans.field.currency')}</Label>
            <Select value={formData.currency} onValueChange={(v) => setFormData({ ...formData, currency: v })}>
              <SelectTrigger aria-label={t('admin.plans.field.currency')}><SelectValue /></SelectTrigger>
              <SelectContent>
                {PLAN_CURRENCIES.map((currency) => (
                  <SelectItem key={currency} value={currency}>{currencyLabel(currency)}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>{t('admin.plans.field.interval')}</Label>
            <Select value={formData.interval} onValueChange={(v) => setFormData({ ...formData, interval: v })}>
              <SelectTrigger aria-label={t('admin.plans.field.interval')}><SelectValue /></SelectTrigger>
              <SelectContent>
                {intervalOptions.map((interval) => (
                  <SelectItem key={interval} value={interval}>{intervalLabel(interval)}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>{t('admin.plans.field.features')}</Label>
            <div className="max-h-56 space-y-2 overflow-y-auto rounded-md border border-input p-3">
              {featureOptions.map((feature) => {
                const known = PLAN_FEATURE_KEYS.includes(feature as (typeof PLAN_FEATURE_KEYS)[number]);
                const label = known
                  ? t(`admin.plans.feature.${feature}`)
                  : tp('admin.plans.unknownFeature', { key: feature });
                return (
                  <label key={feature} className="flex items-start gap-2 text-sm">
                    <input
                      type="checkbox"
                      className="mt-0.5"
                      checked={formData.features.includes(feature)}
                      onChange={(e) => toggleFeature(feature, e.target.checked)}
                    />
                    <span>{label}</span>
                  </label>
                );
              })}
            </div>
          </div>
          <div className="space-y-2">
            <Label>{t('admin.plans.field.maxUsers')}</Label>
            <Input type="number" value={formData.maxUsers} onChange={(e) => setFormData({ ...formData, maxUsers: Number(e.target.value) })} />
          </div>
          <div className="space-y-2">
            <Label>{t('admin.plans.field.maxCashRegisters')}</Label>
            <Input
              type="number"
              min="1"
              placeholder={t('admin.plans.field.unlimited')}
              value={formData.maxCashRegisters}
              onChange={(e) => setFormData({ ...formData, maxCashRegisters: e.target.value })}
            />
          </div>
          <div className="flex items-center gap-2">
            <Switch checked={formData.isActive ?? true} onCheckedChange={(c) => setFormData({ ...formData, isActive: c })} />
            <Label>{t('admin.plans.field.isActive')}</Label>
          </div>
          <Button onClick={handleSave} disabled={create.isPending || update.isPending} className="w-full">
            {create.isPending || update.isPending ? t('common.saving') : t('common.save')}
          </Button>
        </div>
      }
    >
      <div className="flex items-center justify-between mb-6">
        {isMaster ? (
        <Button onClick={openCreate}>
          <Plus className="mr-2 h-4 w-4" />
          {t('admin.plans.new')}
        </Button>
        ) : (
          <span />
        )}
      </div>

      {error && <Alert variant="destructive" className="mb-4"><AlertDescription>{error}</AlertDescription></Alert>}

      <DataTable
        columns={columns}
        rows={plansData}
        loading={loading}
        onEdit={isMaster ? openEdit : undefined}
        onDelete={
          isMaster
            ? (plan) => {
                setDeleteTarget(plan);
                setDeleteOpen(true);
              }
            : undefined
        }
        emptyMessage={t('admin.plans.empty')}
      />

      <ConfirmDialog
        open={deleteOpen}
        title={t('admin.plans.delete')}
        message={tp('admin.plans.deleteConfirm', { name: deleteTarget?.name ?? '' })}
        confirmLabel={t('common.delete')}
        onConfirm={handleDelete}
        onCancel={() => { setDeleteOpen(false); setDeleteTarget(null); }}
        loading={remove.isPending}
      />
    </SlideForm>
  );
}
