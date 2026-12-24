'use client';

import { useRef, useState } from 'react';
import { Copy, MessageCircle } from 'lucide-react';
import { sileo } from 'sileo';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useI18n } from '@/i18n';
import { toastUserFacingApiError } from '@/lib/api/user-facing-api-error';
import {
  buildReceiptWhatsAppMessage,
  copyText,
  publicReceiptUrl,
  whatsappDigits,
  whatsappUrl,
} from '@/lib/whatsapp';
import { formatBs, formatUsd } from '@/features/pos/lib/pos-pricing';
import { requestSaleShareToken } from '../services/receipt-share.service';
import { resolveShareableSaleId } from '../lib/resolve-sale-id';

interface WhatsAppReceiptActionsProps {
  saleId?: string;
  saleCode: string;
  clientMutationId?: string;
  customerPhone?: string;
  storeName: string;
  totalUsd: number;
  totalBs: number;
  onInteract?: () => void;
}

export function WhatsAppReceiptActions({
  saleId,
  saleCode,
  clientMutationId,
  customerPhone,
  storeName,
  totalUsd,
  totalBs,
  onInteract,
}: WhatsAppReceiptActionsProps) {
  const { t, locale } = useI18n();
  const [phonePrompt, setPhonePrompt] = useState(false);
  const [phone, setPhone] = useState(customerPhone ?? '');
  const [busy, setBusy] = useState(false);
  const receiptUrlRef = useRef<string | null>(null);

  const share = async (rawPhone: string) => {
    const digits = whatsappDigits(rawPhone);
    if (!digits) {
      setPhonePrompt(true);
      return;
    }
    setBusy(true);
    onInteract?.();
    try {
      const serverId = await resolveShareableSaleId({
        saleId,
        saleCode,
        clientMutationId,
      });
      if (!serverId) {
        sileo.error({ description: t('pos.receipt.syncPending') });
        return;
      }
      const token = await requestSaleShareToken(serverId);
      const url = publicReceiptUrl(token, window.location.origin);
      receiptUrlRef.current = url;
      const message = buildReceiptWhatsAppMessage({
        storeName,
        saleCode,
        totalUsd: formatUsd(totalUsd),
        totalBs: formatBs(totalBs),
        receiptUrl: url,
        locale,
      });
      window.open(whatsappUrl(digits, message), '_blank', 'noopener,noreferrer');
    } catch (err) {
      toastUserFacingApiError(err, t('pos.receipt.shareError'));
    } finally {
      setBusy(false);
    }
  };

  const handleWhatsApp = () => {
    onInteract?.();
    if (!whatsappDigits(customerPhone) && !whatsappDigits(phone)) {
      setPhonePrompt(true);
      return;
    }
    void share(phone || customerPhone || '');
  };

  const handleCopy = async () => {
    onInteract?.();
    setBusy(true);
    try {
      let url = receiptUrlRef.current;
      if (!url) {
        const serverId = await resolveShareableSaleId({
          saleId,
          saleCode,
          clientMutationId,
        });
        if (!serverId) {
          sileo.error({ description: t('pos.receipt.syncPending') });
          return;
        }
        const token = await requestSaleShareToken(serverId);
        url = publicReceiptUrl(token, window.location.origin);
        receiptUrlRef.current = url;
      }
      await copyText(url);
      sileo.success({ description: t('pos.receipt.linkCopied') });
    } catch (err) {
      toastUserFacingApiError(err, t('pos.receipt.shareError'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-2 receipt-no-print">
      {phonePrompt && (
        <div className="space-y-2 rounded-lg border border-border p-3">
          <Label htmlFor="receipt-whatsapp-phone">{t('pos.receipt.phoneLabel')}</Label>
          <Input
            id="receipt-whatsapp-phone"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            placeholder={t('pos.receipt.phonePlaceholder')}
            autoFocus
          />
          <Button
            type="button"
            className="w-full"
            disabled={busy || !whatsappDigits(phone)}
            onClick={() => void share(phone)}
          >
            {t('pos.receipt.phoneConfirm')}
          </Button>
        </div>
      )}
      <div className="flex gap-2">
        <Button
          type="button"
          variant="outline"
          className="flex-1"
          disabled={busy}
          onClick={() => void handleCopy()}
        >
          <Copy className="mr-2 h-4 w-4" />
          {t('pos.receipt.copyLink')}
        </Button>
        <Button
          type="button"
          className="flex-1"
          disabled={busy}
          onClick={handleWhatsApp}
        >
          <MessageCircle className="mr-2 h-4 w-4" />
          {t('pos.receipt.whatsapp')}
        </Button>
      </div>
    </div>
  );
}
