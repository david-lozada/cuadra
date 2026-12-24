'use client';

import { useEffect, useMemo, useState } from 'react';
import { DollarSign, Plus, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { RoleGuard } from '@/components/ui/role-guard';
import { DangerZone } from '@/features/reference-crud/components/danger-zone';
import { Field } from '@/features/reference-crud/components/field';
import { ReferenceModal } from '@/features/reference-crud/components/reference-modal';
import { RowActions } from '@/features/reference-crud/components/row-actions';
import { SearchField } from '@/features/reference-crud/components/search-field';
import { TableKeyboardRoot } from '@/components/ui/table-keyboard-root';
import { SummaryStrip } from '@/features/reference-crud/components/summary-strip';
import { TableFooter } from '@/features/reference-crud/components/table-footer';
import { useExchangeRates } from '@/features/exchange-rates/hooks/use-exchange-rates';
import {
  ExchangeRateDay,
  CreateExchangeRateRequest,
} from '@/features/exchange-rates/models/exchange-rate.model';
import { exchangeRateService } from '@/features/exchange-rates/services/exchange-rate.service';
import { useI18n } from '@/i18n';
import { sileo } from 'sileo';
import { useAuth } from '@/providers/auth-provider';
import apiClient from '@/lib/api/api-client';
import { userFacingApiError, toastUserFacingApiError } from '@/lib/api/user-facing-api-error';
import { hasMinLevel } from '@/lib/auth/roles';

const PAGE_SIZE = 12;

function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleDateString();
}

export default function ExchangeRatesPage() {
  const { items: rates, isLoading, create, update, remove } = useExchangeRates();
  const { t, tp } = useI18n();
  const { effectiveRoleSlug } = useAuth();
  const canEdit = hasMinLevel(effectiveRoleSlug, 80);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [selected, setSelected] = useState<ExchangeRateDay | null>(null);
  const [latestDay, setLatestDay] = useState<ExchangeRateDay | null>(null);
  const [form, setForm] = useState<CreateExchangeRateRequest>({});
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<ExchangeRateDay | null>(null);

  const refreshLatest = () => {
    exchangeRateService.getLatest().then((day) => {
      setLatestDay(day?.id ? day : null);
    }).catch(() => {
      setLatestDay(null);
    });
  };

  useEffect(() => {
    refreshLatest();
  }, []);

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    if (!needle) return rates;
    return rates.filter((rate) =>
      `${formatDate(rate.date)} ${rate.source ?? ''} ${rate.rateBcvUsd ?? ''} ${rate.rateParalelo ?? ''}`
        .toLowerCase()
        .includes(needle),
    );
  }, [rates, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageRows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const openCreate = () => {
    setSelected(null);
    setError('');
    setForm({ date: new Date().toISOString().split('T')[0], source: 'manual' });
    setFormOpen(true);
  };

  const openEdit = (item: ExchangeRateDay) => {
    setSelected(item);
    setError('');
    setForm({
      rateBcvUsd: item.rateBcvUsd ?? undefined,
      rateParalelo: item.rateParalelo ?? undefined,
      date: item.date ? item.date.split('T')[0] : undefined,
      source: item.source ?? undefined,
    });
    setFormOpen(true);
  };

  const handleSync = async () => {
    setSyncing(true);
    try {
      await apiClient.post('/exchange-rates/sync');
      sileo.success({ description: t('exchangeRates.synced') });
      refreshLatest();
    } catch (err) {
      toastUserFacingApiError(err, t('exchangeRates.error.sync'));
    } finally {
      setSyncing(false);
    }
  };

  const handleSave = () => {
    setError('');
    if (selected) {
      update.mutate(
        { id: selected.id, data: form },
        {
          onSuccess: () => {
            sileo.success({ description: t('exchangeRates.updated') });
            setFormOpen(false);
            refreshLatest();
          },
          onError: (err) => setError(userFacingApiError(err, t('exchangeRates.error.save'))),
        },
      );
      return;
    }
    create.mutate(form, {
      onSuccess: () => {
        sileo.success({ description: t('exchangeRates.created') });
        setFormOpen(false);
        refreshLatest();
      },
      onError: (err) => setError(userFacingApiError(err, t('exchangeRates.error.save'))),
    });
  };

  const handleDelete = () => {
    if (!deleteTarget) return;
    remove.mutate(deleteTarget.id, {
      onSuccess: () => {
        sileo.success({ description: t('exchangeRates.deleted') });
        setDeleteTarget(null);
        setFormOpen(false);
        refreshLatest();
      },
      onError: (err) => setError(userFacingApiError(err, t('exchangeRates.error.delete'))),
    });
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <p className="text-[12.5px] text-muted-foreground">{t('exchangeRates.subtitle')}</p>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" className="h-8 rounded-lg" onClick={handleSync} disabled={syncing}>
            <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
            {syncing ? t('common.loading') : t('exchangeRates.sync')}
          </Button>
          <RoleGuard minLevel={80}>
            <Button className="h-8 rounded-lg" onClick={openCreate}>
              <Plus className="h-3.5 w-3.5" />
              {t('exchangeRates.new')}
            </Button>
          </RoleGuard>
        </div>
      </div>

      <SummaryStrip
        items={[
          {
            label: t('exchangeRates.field.bcv'),
            value: latestDay?.rateBcvUsd != null ? latestDay.rateBcvUsd.toFixed(2) : '—',
            hint: latestDay?.date ? formatDate(latestDay.date) : undefined,
            icon: <DollarSign className="h-4 w-4" />,
          },
          {
            label: t('exchangeRates.field.paralelo'),
            value: latestDay?.rateParalelo != null ? latestDay.rateParalelo.toFixed(2) : '—',
            icon: <DollarSign className="h-4 w-4" />,
          },
          {
            label: t('exchangeRates.kpi.total'),
            value: String(rates.length),
            icon: <DollarSign className="h-4 w-4" />,
          },
        ]}
      />

      <SearchField
        value={search}
        onChange={(value) => {
          setSearch(value);
          setPage(1);
        }}
        placeholder={t('exchangeRates.search')}
      />

      {isLoading ? (
        <div className="space-y-2 rounded-xl border border-border bg-card p-4" aria-busy="true">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-10 w-full" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-border bg-card">
          <EmptyState icon={DollarSign} title={t('exchangeRates.empty')} />
        </div>
      ) : (
        <TableKeyboardRoot
          className="overflow-hidden rounded-xl border border-border bg-card"
          onPagePrev={() => setPage(page - 1)}
          onPageNext={() => setPage(page + 1)}
          canPagePrev={page > 1}
          canPageNext={page < totalPages}
        >
          <div className="overflow-x-auto">
            <table className="w-full border-collapse" aria-label={t('exchangeRates.tableLabel')}>
              <thead>
                <tr className="bg-[#181d23] text-left text-[10.5px] font-semibold uppercase tracking-wide text-muted-foreground">
                  <th className="px-2.5 py-2.5">{t('exchangeRates.field.date')}</th>
                  <th className="px-2.5 py-2.5 text-right">{t('exchangeRates.field.bcv')}</th>
                  <th className="px-2.5 py-2.5 text-right">{t('exchangeRates.field.paralelo')}</th>
                  <th className="px-2.5 py-2.5">{t('exchangeRates.field.source')}</th>
                  <th className="w-24 px-2.5 py-2.5" />
                </tr>
              </thead>
              <tbody>
                {pageRows.map((rate) => (
                  <tr key={rate.id} className="border-b border-[#232b34] last:border-b-0 hover:bg-elevated/40">
                    <td className="h-11 px-2.5 text-[12.5px] font-semibold">{formatDate(rate.date)}</td>
                    <td className="h-11 px-2.5 text-right text-[12.5px] tabular-nums">
                      {rate.rateBcvUsd?.toFixed(2) ?? '—'}
                    </td>
                    <td className="h-11 px-2.5 text-right text-[12.5px] tabular-nums">
                      {rate.rateParalelo?.toFixed(2) ?? '—'}
                    </td>
                    <td className="h-11 px-2.5 text-[12.5px] text-[#a9b6c2]">{rate.source ?? '—'}</td>
                    <td className="h-11 px-2.5">
                      <RowActions
                        editLabel={t('common.edit')}
                        deleteLabel={t('common.delete')}
                        moreLabel={t('common.more')}
                        onEdit={canEdit ? () => openEdit(rate) : undefined}
                        onDelete={canEdit ? () => setDeleteTarget(rate) : undefined}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <TableFooter
            label={tp('exchangeRates.showing', { shown: String(pageRows.length), total: String(filtered.length) })}
            page={page}
            totalPages={totalPages}
            onPageChange={setPage}
          />
        </TableKeyboardRoot>
      )}

      <ReferenceModal
        open={formOpen}
        title={selected ? t('exchangeRates.edit') : t('exchangeRates.new')}
        subtitle={selected ? formatDate(selected.date) : t('exchangeRates.createSubtitle')}
        icon={<DollarSign className="h-[18px] w-[18px]" />}
        error={error}
        saving={create.isPending || update.isPending}
        saveLabel={selected ? t('categories.saveChanges') : t('common.save')}
        cancelLabel={t('common.cancel')}
        hint={t('referenceCrud.modalHint')}
        onClose={() => setFormOpen(false)}
        onSave={handleSave}
      >
        <Field label={t('exchangeRates.field.date')} htmlFor="rate-date">
          <Input
            id="rate-date"
            type="date"
            autoFocus
            className="h-9 rounded-lg bg-background"
            value={form.date ?? ''}
            onChange={(e) => setForm({ ...form, date: e.target.value })}
          />
        </Field>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <Field label={t('exchangeRates.field.bcv')} htmlFor="rate-bcv">
            <Input
              id="rate-bcv"
              type="number"
              step="0.01"
              className="h-9 rounded-lg bg-background"
              value={form.rateBcvUsd ?? ''}
              onChange={(e) =>
                setForm({
                  ...form,
                  rateBcvUsd: e.target.value === '' ? undefined : Number(e.target.value),
                })
              }
            />
          </Field>
          <Field label={t('exchangeRates.field.paralelo')} htmlFor="rate-paralelo">
            <Input
              id="rate-paralelo"
              type="number"
              step="0.01"
              className="h-9 rounded-lg bg-background"
              value={form.rateParalelo ?? ''}
              onChange={(e) =>
                setForm({
                  ...form,
                  rateParalelo: e.target.value === '' ? undefined : Number(e.target.value),
                })
              }
            />
          </Field>
        </div>
        {selected && canEdit && (
          <DangerZone
            title={t('exchangeRates.delete')}
            description={t('exchangeRates.deleteSafe')}
            actionLabel={t('categories.deleteAction')}
            onDelete={() => setDeleteTarget(selected)}
          />
        )}
      </ReferenceModal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={t('exchangeRates.delete')}
        message={t('exchangeRates.deleteConfirm')}
        confirmLabel={t('common.delete')}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
        loading={remove.isPending}
      />
    </div>
  );
}
