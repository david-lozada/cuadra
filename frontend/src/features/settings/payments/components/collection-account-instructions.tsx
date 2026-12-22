'use client';

import { useMemo, useState } from 'react';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useI18n } from '@/i18n';
import { getBankName } from '@/lib/venezuela-banks';
import { useActivePaymentAccounts } from '../hooks/use-payment-accounts';
import type {
  PaymentAccount,
  PaymentAccountType,
} from '../models/payment-account.model';

const METHOD_TYPES: Record<string, PaymentAccountType[]> = {
  pagoMovil: ['pago_movil'],
  transfer: [
    'transferencia_ves',
    'transferencia_usd',
    'zelle',
    'binance_pay',
    'otro',
  ],
};

interface CollectionAccountInstructionsProps {
  method: 'pagoMovil' | 'transfer' | 'all';
  compact?: boolean;
}

function detailLines(account: PaymentAccount, t: (key: string) => string) {
  const d = account.details;
  if (account.type === 'pago_movil') {
    return [
      d.bankId ? `${t('collectionMethods.field.bank')}: ${getBankName(d.bankId)}` : null,
      d.phoneNumber ? `${t('collectionMethods.field.phoneNumber')}: ${d.phoneNumber}` : null,
      d.idNumber ? `${t('collectionMethods.field.idNumber')}: ${d.idNumber}` : null,
      d.holderName ? `${t('collectionMethods.field.holderName')}: ${d.holderName}` : null,
    ];
  }
  if (account.type === 'zelle') {
    return [
      d.email ? `${t('collectionMethods.field.email')}: ${d.email}` : null,
      d.phone ? `${t('collectionMethods.field.phone')}: ${d.phone}` : null,
      d.holderName ? `${t('collectionMethods.field.holderName')}: ${d.holderName}` : null,
    ];
  }
  if (account.type === 'transferencia_usd') {
    return [
      d.bankName ? `${t('collectionMethods.field.bankName')}: ${d.bankName}` : null,
      d.accountNumber ? `${t('collectionMethods.field.accountNumber')}: ${d.accountNumber}` : null,
      d.routingNumber ? `${t('collectionMethods.field.routingNumber')}: ${d.routingNumber}` : null,
      d.iban ? `${t('collectionMethods.field.iban')}: ${d.iban}` : null,
      d.holderName ? `${t('collectionMethods.field.holderName')}: ${d.holderName}` : null,
      d.notes ? `${t('collectionMethods.field.notes')}: ${d.notes}` : null,
    ];
  }
  if (account.type === 'transferencia_ves') {
    return [
      d.bankId ? `${t('collectionMethods.field.bank')}: ${getBankName(d.bankId)}` : null,
      d.accountNumber ? `${t('collectionMethods.field.accountNumber')}: ${d.accountNumber}` : null,
      d.idNumber ? `${t('collectionMethods.field.idNumber')}: ${d.idNumber}` : null,
      d.holderName ? `${t('collectionMethods.field.holderName')}: ${d.holderName}` : null,
    ];
  }
  if (account.type === 'binance_pay') {
    return [
      d.payId ? `${t('collectionMethods.field.payId')}: ${d.payId}` : null,
      d.email ? `${t('collectionMethods.field.email')}: ${d.email}` : null,
      d.holderName ? `${t('collectionMethods.field.holderName')}: ${d.holderName}` : null,
    ];
  }
  return [
    d.label ? `${t('collectionMethods.field.label')}: ${d.label}` : null,
    d.instructions ?? null,
  ];
}

export function CollectionAccountInstructions({
  method,
  compact = false,
}: CollectionAccountInstructionsProps) {
  const { t } = useI18n();
  const { data: accounts = [], isError } = useActivePaymentAccounts();
  const filtered = useMemo(() => {
    if (method === 'all') return accounts;
    const types = METHOD_TYPES[method] ?? [];
    return accounts.filter((account) => types.includes(account.type));
  }, [accounts, method]);

  const defaultAccount =
    filtered.find((account) => account.isDefault) ?? filtered[0] ?? null;
  const [selectedId, setSelectedId] = useState<string>('');
  const selected =
    filtered.find((account) => account.id === selectedId) ?? defaultAccount;

  if (isError || filtered.length === 0 || !selected) return null;

  return (
    <div
      className={
        compact
          ? 'mt-2.5 rounded-[9px] border border-[#2e3843] bg-[#14181d] px-2.5 py-2'
          : 'rounded-lg border border-border/50 bg-muted/30 p-3 space-y-2'
      }
    >
      <Label className={compact ? 'text-[10.5px] font-semibold uppercase tracking-[.4px] text-[#93a1ae]' : 'text-xs'}>
        {t('collectionMethods.pos.receiveIn')}
      </Label>
      {filtered.length > 1 && (
        <Select
          value={selected.id}
          onValueChange={setSelectedId}
        >
          <SelectTrigger className={compact ? 'mt-1 h-8 border-[#2e3843] bg-[#1c2229] text-[#e6edf3]' : 'h-9'}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {filtered.map((account) => (
              <SelectItem key={account.id} value={account.id}>
                {account.alias}
                {account.isDefault ? ` · ${t('collectionMethods.default')}` : ''}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
      <div className={compact ? 'mt-1 space-y-0.5 text-[11.5px] text-[#c9d4de]' : 'space-y-0.5 text-sm'}>
        {filtered.length === 1 && (
          <p className="font-medium">{selected.alias}</p>
        )}
        {detailLines(selected, t)
          .filter((line): line is string => Boolean(line))
          .map((line) => (
            <p key={line}>{line}</p>
          ))}
      </div>
    </div>
  );
}
