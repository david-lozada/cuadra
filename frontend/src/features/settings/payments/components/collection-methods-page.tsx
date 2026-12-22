'use client';

import { useMemo, useState } from 'react';
import { Landmark, Plus } from 'lucide-react';
import { sileo } from 'sileo';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { SlideForm } from '@/components/ui/slide-form';
import { Switch } from '@/components/ui/switch';
import { useI18n } from '@/i18n';
import { userFacingApiError } from '@/lib/api/user-facing-api-error';
import { VENEZUELA_BANKS } from '@/lib/venezuela-banks';
import { usePaymentAccounts } from '../hooks/use-payment-accounts';
import {
  formatAccountSummary,
  validatePaymentAccountDetails,
} from '../lib/payment-account-details';
import {
  PAYMENT_ACCOUNT_TYPES,
  defaultCurrencyForType,
  type PaymentAccount,
  type PaymentAccountCurrency,
  type PaymentAccountType,
} from '../models/payment-account.model';

const emptyDetails = (): Record<string, string> => ({});

export default function CollectionMethodsPage() {
  const { t } = useI18n();
  const {
    accounts,
    loading,
    error,
    create,
    update,
    setActive,
    setDefault,
    remove,
  } = usePaymentAccounts();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<PaymentAccount | null>(null);
  const [alias, setAlias] = useState('');
  const [type, setType] = useState<PaymentAccountType>('pago_movil');
  const [currency, setCurrency] = useState<PaymentAccountCurrency>('VES');
  const [details, setDetails] = useState<Record<string, string>>(emptyDetails);
  const [isActive, setIsActive] = useState(true);
  const [formError, setFormError] = useState('');
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const grouped = useMemo(() => {
    return PAYMENT_ACCOUNT_TYPES.map((accountType) => ({
      type: accountType,
      items: accounts.filter((account) => account.type === accountType),
    })).filter((group) => group.items.length > 0);
  }, [accounts]);

  const openCreate = () => {
    setEditing(null);
    setAlias('');
    setType('pago_movil');
    setCurrency('VES');
    setDetails(emptyDetails());
    setIsActive(true);
    setFormError('');
    setFormOpen(true);
  };

  const openEdit = (account: PaymentAccount) => {
    setEditing(account);
    setAlias(account.alias);
    setType(account.type);
    setCurrency(account.currency);
    setDetails({ ...account.details });
    setIsActive(account.isActive);
    setFormError('');
    setFormOpen(true);
  };

  const setDetail = (key: string, value: string) => {
    setDetails((prev) => ({ ...prev, [key]: value }));
  };

  const handleTypeChange = (next: PaymentAccountType) => {
    setType(next);
    setCurrency(defaultCurrencyForType(next));
    setDetails(emptyDetails());
  };

  const handleSave = () => {
    setFormError('');
    if (!alias.trim()) {
      setFormError(t('collectionMethods.error.alias'));
      return;
    }
    const detailsError = validatePaymentAccountDetails(type, details);
    if (detailsError) {
      setFormError(t(detailsError));
      return;
    }

    const payload = {
      alias: alias.trim(),
      type,
      currency,
      details,
      isActive,
    };

    if (editing) {
      update.mutate(
        { id: editing.id, data: payload },
        {
          onSuccess: () => {
            sileo.success({ description: t('collectionMethods.updated') });
            setFormOpen(false);
          },
          onError: (err) => {
            userFacingApiError(err, t('collectionMethods.error.save'));
          },
        },
      );
      return;
    }

    create.mutate(payload, {
      onSuccess: () => {
        sileo.success({ description: t('collectionMethods.created') });
        setFormOpen(false);
      },
      onError: (err) => {
        userFacingApiError(err, t('collectionMethods.error.save'));
      },
    });
  };

  return (
    <SlideForm
      open={formOpen}
      title={editing ? t('collectionMethods.edit') : t('collectionMethods.new')}
      onClose={() => setFormOpen(false)}
      panel={
        <div className="space-y-4">
          {formError && (
            <Alert variant="destructive">
              <AlertDescription>{formError}</AlertDescription>
            </Alert>
          )}
          <div className="space-y-2">
            <Label>{t('collectionMethods.field.alias')}</Label>
            <Input
              value={alias}
              onChange={(e) => setAlias(e.target.value)}
              placeholder={t('collectionMethods.aliasPlaceholder')}
              autoFocus
            />
          </div>
          <div className="space-y-2">
            <Label>{t('collectionMethods.field.type')}</Label>
            <Select
              value={type}
              onValueChange={(value) => handleTypeChange(value as PaymentAccountType)}
              disabled={Boolean(editing)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PAYMENT_ACCOUNT_TYPES.map((accountType) => (
                  <SelectItem key={accountType} value={accountType}>
                    {t(`collectionMethods.type.${accountType}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {type === 'otro' && (
            <div className="space-y-2">
              <Label>{t('collectionMethods.field.currency')}</Label>
              <Select
                value={currency}
                onValueChange={(value) => setCurrency(value as PaymentAccountCurrency)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="VES">VES</SelectItem>
                  <SelectItem value="USD">USD</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}
          <TypeFields type={type} details={details} onChange={setDetail} />
          <div className="flex items-center gap-2">
            <Switch checked={isActive} onCheckedChange={setIsActive} />
            <Label>{t('collectionMethods.field.isActive')}</Label>
          </div>
          <Button
            className="w-full"
            onClick={handleSave}
            disabled={create.isPending || update.isPending}
          >
            {create.isPending || update.isPending
              ? t('common.saving')
              : t('common.save')}
          </Button>
        </div>
      }
    >
      <div className="space-y-6">
        <p className="max-w-3xl text-sm text-muted-foreground">
          {t('collectionMethods.subtitle')}
        </p>

        <div className="flex justify-end">
          <Button onClick={openCreate}>
            <Plus className="mr-1 h-4 w-4" />
            {t('collectionMethods.new')}
          </Button>
        </div>

        {error && (
          <Alert variant="destructive">
            <AlertDescription>{t('collectionMethods.error.load')}</AlertDescription>
          </Alert>
        )}

        {loading && (
          <div className="space-y-3">
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
        )}

        {!loading && accounts.length === 0 && (
          <EmptyState
            icon={Landmark}
            title={t('collectionMethods.empty')}
            description={t('collectionMethods.emptyHint')}
            action={
              <Button onClick={openCreate}>{t('collectionMethods.new')}</Button>
            }
          />
        )}

        {grouped.map((group) => (
          <Card key={group.type}>
            <CardHeader>
              <CardTitle>{t(`collectionMethods.type.${group.type}`)}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {group.items.map((account) => (
                <div
                  key={account.id}
                  className="flex flex-col gap-3 rounded-lg border border-border/60 p-3 md:flex-row md:items-center md:justify-between"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-medium">{account.alias}</p>
                      <Badge variant="secondary">{account.currency}</Badge>
                      {account.isDefault && (
                        <Badge>{t('collectionMethods.default')}</Badge>
                      )}
                      {!account.isActive && (
                        <Badge variant="outline">
                          {t('collectionMethods.inactive')}
                        </Badge>
                      )}
                    </div>
                    <p className="truncate text-sm text-muted-foreground">
                      {formatAccountSummary(account.type, account.details)}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex items-center gap-2">
                      <Switch
                        checked={account.isActive}
                        onCheckedChange={(checked) =>
                          setActive.mutate(
                            { id: account.id, isActive: checked },
                            {
                              onError: (err) =>
                              userFacingApiError(
                                err,
                                t('collectionMethods.error.save'),
                              ),
                            },
                          )
                        }
                      />
                      <span className="text-xs text-muted-foreground">
                        {t('collectionMethods.field.isActive')}
                      </span>
                    </div>
                    {!account.isDefault && account.isActive && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          setDefault.mutate(account.id, {
                            onSuccess: () =>
                              sileo.success({
                                description: t('collectionMethods.defaultSet'),
                              }),
                          })
                        }
                      >
                        {t('collectionMethods.makeDefault')}
                      </Button>
                    )}
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => openEdit(account)}
                    >
                      {t('common.edit')}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setDeleteId(account.id)}
                    >
                      {t('common.delete')}
                    </Button>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        ))}

        <ConfirmDialog
          open={Boolean(deleteId)}
          title={t('collectionMethods.deleteTitle')}
          message={t('collectionMethods.deleteMessage')}
          confirmLabel={t('common.delete')}
          onCancel={() => setDeleteId(null)}
          onConfirm={() => {
            if (!deleteId) return;
            remove.mutate(deleteId, {
              onSuccess: () => {
                sileo.success({ description: t('collectionMethods.deleted') });
                setDeleteId(null);
              },
              onError: (err) =>
                userFacingApiError(err, t('collectionMethods.error.delete')),
            });
          }}
        />
      </div>
    </SlideForm>
  );
}

function TypeFields({
  type,
  details,
  onChange,
}: {
  type: PaymentAccountType;
  details: Record<string, string>;
  onChange: (key: string, value: string) => void;
}) {
  const { t } = useI18n();

  if (type === 'pago_movil') {
    return (
      <>
        <BankSelect value={details.bankId ?? ''} onChange={(value) => onChange('bankId', value)} />
        <Field
          label={t('collectionMethods.field.phoneNumber')}
          value={details.phoneNumber ?? ''}
          onChange={(value) => onChange('phoneNumber', value)}
          placeholder={t('pagoMovil.phonePlaceholder')}
        />
        <Field
          label={t('collectionMethods.field.idNumber')}
          value={details.idNumber ?? ''}
          onChange={(value) => onChange('idNumber', value)}
          placeholder={t('pagoMovil.idPlaceholder')}
        />
        <Field
          label={t('collectionMethods.field.holderName')}
          value={details.holderName ?? ''}
          onChange={(value) => onChange('holderName', value)}
        />
      </>
    );
  }

  if (type === 'zelle') {
    return (
      <>
        <Field
          label={t('collectionMethods.field.email')}
          value={details.email ?? ''}
          onChange={(value) => onChange('email', value)}
        />
        <Field
          label={t('collectionMethods.field.phone')}
          value={details.phone ?? ''}
          onChange={(value) => onChange('phone', value)}
        />
        <Field
          label={t('collectionMethods.field.holderName')}
          value={details.holderName ?? ''}
          onChange={(value) => onChange('holderName', value)}
        />
      </>
    );
  }

  if (type === 'transferencia_usd') {
    return (
      <>
        <Field
          label={t('collectionMethods.field.bankName')}
          value={details.bankName ?? ''}
          onChange={(value) => onChange('bankName', value)}
        />
        <Field
          label={t('collectionMethods.field.accountNumber')}
          value={details.accountNumber ?? ''}
          onChange={(value) => onChange('accountNumber', value)}
        />
        <Field
          label={t('collectionMethods.field.routingNumber')}
          value={details.routingNumber ?? ''}
          onChange={(value) => onChange('routingNumber', value)}
        />
        <Field
          label={t('collectionMethods.field.iban')}
          value={details.iban ?? ''}
          onChange={(value) => onChange('iban', value)}
        />
        <Field
          label={t('collectionMethods.field.holderName')}
          value={details.holderName ?? ''}
          onChange={(value) => onChange('holderName', value)}
        />
        <Field
          label={t('collectionMethods.field.notes')}
          value={details.notes ?? ''}
          onChange={(value) => onChange('notes', value)}
        />
      </>
    );
  }

  if (type === 'transferencia_ves') {
    return (
      <>
        <BankSelect value={details.bankId ?? ''} onChange={(value) => onChange('bankId', value)} />
        <Field
          label={t('collectionMethods.field.accountNumber')}
          value={details.accountNumber ?? ''}
          onChange={(value) => onChange('accountNumber', value)}
        />
        <Field
          label={t('collectionMethods.field.idNumber')}
          value={details.idNumber ?? ''}
          onChange={(value) => onChange('idNumber', value)}
          placeholder={t('pagoMovil.idPlaceholder')}
        />
        <Field
          label={t('collectionMethods.field.holderName')}
          value={details.holderName ?? ''}
          onChange={(value) => onChange('holderName', value)}
        />
      </>
    );
  }

  if (type === 'binance_pay') {
    return (
      <>
        <Field
          label={t('collectionMethods.field.payId')}
          value={details.payId ?? ''}
          onChange={(value) => onChange('payId', value)}
        />
        <Field
          label={t('collectionMethods.field.email')}
          value={details.email ?? ''}
          onChange={(value) => onChange('email', value)}
        />
        <Field
          label={t('collectionMethods.field.holderName')}
          value={details.holderName ?? ''}
          onChange={(value) => onChange('holderName', value)}
        />
      </>
    );
  }

  return (
    <>
      <Field
        label={t('collectionMethods.field.label')}
        value={details.label ?? ''}
        onChange={(value) => onChange('label', value)}
      />
      <Field
        label={t('collectionMethods.field.instructions')}
        value={details.instructions ?? ''}
        onChange={(value) => onChange('instructions', value)}
      />
    </>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <Input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
      />
    </div>
  );
}

function BankSelect({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const { t } = useI18n();
  return (
    <div className="space-y-2">
      <Label>{t('collectionMethods.field.bank')}</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger>
          <SelectValue placeholder={t('pagoMovil.selectBank')} />
        </SelectTrigger>
        <SelectContent>
          {VENEZUELA_BANKS.map((bank) => (
            <SelectItem key={bank.id} value={bank.id}>
              {bank.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
