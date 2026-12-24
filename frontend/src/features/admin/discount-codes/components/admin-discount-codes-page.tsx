'use client';

import { useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DataTable } from '@/components/ui/data-table';
import { SlideForm } from '@/components/ui/slide-form';
import { useI18n } from '@/i18n';
import { sileo } from 'sileo';
import { userFacingApiError } from '@/lib/api/user-facing-api-error';
import { useAuth } from '@/providers/auth-provider';
import { isMasterRole } from '@/lib/auth/roles';
import { useAdminDiscountCodes } from '../hooks/use-admin-discount-codes';
import { adminDiscountCodesService } from '../services/admin-discount-codes.service';
import type {
  AdminDiscountCode,
  AdminDiscountRedemption,
  CreateAdminDiscountCodeRequest,
} from '../models/admin-discount-code.model';
import { subscriptionPaymentService } from '@/features/billing/services/subscription-payment.service';
import { useQuery } from '@tanstack/react-query';
import { AdminDiscountCodeForm } from './admin-discount-code-form';
import { useAdminDiscountCodeColumns } from './admin-discount-code-columns';
import {
  EMPTY_DISCOUNT_CODE_FORM,
  type DiscountCodeFormState,
} from '../lib/discount-code-form';

function toIsoDate(value: string): string | null {
  if (!value) return null;
  return new Date(`${value}T00:00:00.000Z`).toISOString();
}

export default function AdminDiscountCodesPage() {
  const { t, tp } = useI18n();
  const { systemRoleSlug } = useAuth();
  const isMaster = isMasterRole(systemRoleSlug);
  const { items, isLoading, create, update } = useAdminDiscountCodes();
  const [formOpen, setFormOpen] = useState(false);
  const [selected, setSelected] = useState<AdminDiscountCode | null>(null);
  const [form, setForm] = useState<DiscountCodeFormState>(EMPTY_DISCOUNT_CODE_FORM);
  const [error, setError] = useState('');
  const [redemptionsFor, setRedemptionsFor] = useState<AdminDiscountCode | null>(null);
  const [redemptions, setRedemptions] = useState<AdminDiscountRedemption[]>([]);
  const [redemptionsLoading, setRedemptionsLoading] = useState(false);

  const plansQuery = useQuery({
    queryKey: ['billingPlansForDiscountCodes'],
    queryFn: () => subscriptionPaymentService.listAdminPlans(),
  });

  const offeredPlans = useMemo(
    () =>
      (plansQuery.data ?? []).filter((plan) =>
        ['basico', 'negocio', 'profesional', 'free', 'starter', 'professional'].includes(
          plan.name,
        ),
      ),
    [plansQuery.data],
  );
  const openCreate = () => {
    setSelected(null);
    setError('');
    setForm(EMPTY_DISCOUNT_CODE_FORM);
    setFormOpen(true);
  };

  const openEdit = (row: AdminDiscountCode) => {
    setSelected(row);
    setError('');
    setForm({
      code: row.code,
      type: row.type,
      value: row.type === 'FIXED_USD' ? (row.value / 100).toFixed(2) : String(row.value),
      monthly:
        row.applicableIntervals.length === 0 || row.applicableIntervals.includes('monthly'),
      annual:
        row.applicableIntervals.length === 0 || row.applicableIntervals.includes('annual'),
      duration: row.duration,
      durationCycles: String(row.durationCycles ?? 3),
      maxRedemptions: row.maxRedemptions == null ? '' : String(row.maxRedemptions),
      maxPerOrg: String(row.maxPerOrg),
      startsAt: row.startsAt ? row.startsAt.slice(0, 10) : '',
      expiresAt: row.expiresAt ? row.expiresAt.slice(0, 10) : '',
      isActive: row.isActive,
      note: row.note ?? '',
      planIds: row.planIds,
    });
    setFormOpen(true);
  };

  const toRequest = (): CreateAdminDiscountCodeRequest => {
    const intervals: Array<'monthly' | 'annual'> = [];
    if (form.monthly) intervals.push('monthly');
    if (form.annual) intervals.push('annual');
    const both = intervals.length === 2;
    return {
      code: form.code.trim().toUpperCase(),
      type: form.type,
      value:
        form.type === 'PERCENTAGE'
          ? Number(form.value)
          : Math.round(Number(form.value) * 100),
      applicableIntervals: both || intervals.length === 0 ? [] : intervals,
      duration: form.duration,
      durationCycles:
        form.duration === 'REPEATING' ? Number(form.durationCycles) : undefined,
      maxRedemptions: form.maxRedemptions.trim()
        ? Number(form.maxRedemptions)
        : null,
      maxPerOrg: Number(form.maxPerOrg) || 1,
      startsAt: toIsoDate(form.startsAt),
      expiresAt: toIsoDate(form.expiresAt),
      isActive: form.isActive,
      note: form.note.trim() || null,
      planIds: form.planIds,
    };
  };

  const handleSave = () => {
    setError('');
    const payload = toRequest();
    if (selected) {
      update.mutate(
        {
          id: selected.id,
          data: {
            type: payload.type,
            value: payload.value,
            applicableIntervals: payload.applicableIntervals,
            duration: payload.duration,
            durationCycles: payload.durationCycles,
            maxRedemptions: payload.maxRedemptions,
            maxPerOrg: payload.maxPerOrg,
            startsAt: payload.startsAt,
            expiresAt: payload.expiresAt,
            isActive: payload.isActive,
            note: payload.note,
            planIds: payload.planIds,
          },
        },
        {
          onSuccess: () => {
            sileo.success({ description: t('admin.discountCodes.updated') });
            setFormOpen(false);
          },
          onError: (err) => {
            setError(userFacingApiError(err, t('admin.discountCodes.error.save')));
          },
        },
      );
    } else {
      create.mutate(payload, {
        onSuccess: () => {
          sileo.success({ description: t('admin.discountCodes.created') });
          setFormOpen(false);
        },
        onError: (err) => {
          setError(userFacingApiError(err, t('admin.discountCodes.error.save')));
        },
      });
    }
  };

  const copyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      sileo.success({ description: t('admin.discountCodes.copied') });
    } catch {
      sileo.error({ description: t('admin.discountCodes.error.copy') });
    }
  };

  const openRedemptions = async (row: AdminDiscountCode) => {
    setRedemptionsFor(row);
    setRedemptionsLoading(true);
    try {
      const data = await adminDiscountCodesService.listRedemptions(row.id);
      setRedemptions(data);
    } catch (err) {
      userFacingApiError(err, t('admin.discountCodes.error.loadRedemptions'));
      setRedemptions([]);
    } finally {
      setRedemptionsLoading(false);
    }
  };

  const columns = useAdminDiscountCodeColumns({
    isMaster,
    onCopy: (code) => void copyCode(code),
    onToggleActive: (row, checked) =>
      update.mutate(
        { id: row.id, data: { isActive: checked } },
        {
          onSuccess: () =>
            sileo.success({ description: t('admin.discountCodes.updated') }),
          onError: (err) =>
            userFacingApiError(err, t('admin.discountCodes.error.save')),
        },
      ),
    onRedemptions: (row) => void openRedemptions(row),
    onEdit: openEdit,
  });

  return (
    <>
      <SlideForm
        open={formOpen}
        title={selected ? t('admin.discountCodes.edit') : t('admin.discountCodes.new')}
        onClose={() => setFormOpen(false)}
        panel={
          <AdminDiscountCodeForm
            form={form}
            selected={Boolean(selected)}
            offeredPlans={offeredPlans}
            error={error}
            saving={create.isPending || update.isPending}
            onChange={setForm}
            onSave={handleSave}
          />
        }
      >
        <div className="flex items-center justify-between mb-6">
          {isMaster ? (
            <Button onClick={openCreate}>
              <Plus className="mr-2 h-4 w-4" />
              {t('admin.discountCodes.new')}
            </Button>
          ) : (
            <span />
          )}
        </div>
        <DataTable
          columns={columns}
          rows={items}
          loading={isLoading}
          emptyMessage={t('admin.discountCodes.empty')}
        />
      </SlideForm>

      <SlideForm
        open={Boolean(redemptionsFor)}
        title={tp('admin.discountCodes.redemptionsTitle', {
          code: redemptionsFor?.code ?? '',
        })}
        onClose={() => setRedemptionsFor(null)}
        panel={
          <div className="space-y-3">
            {redemptionsLoading ? (
              <p className="text-sm text-muted-foreground">{t('common.loading')}</p>
            ) : redemptions.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {t('admin.discountCodes.redemptionsEmpty')}
              </p>
            ) : (
              <ul className="space-y-2">
                {redemptions.map((row) => (
                  <li key={row.id} className="rounded-lg border border-border/60 p-3 text-sm">
                    <p className="font-medium">{row.organization.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {t(`admin.discountCodes.redemptionStatus.${row.status}`)} ·{' '}
                      {tp('admin.discountCodes.cycle', { cycle: String(row.cycleNumber) })} · $
                      {(row.finalAmountCents / 100).toFixed(2)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        }
      >
        <></>
      </SlideForm>
    </>
  );
}
