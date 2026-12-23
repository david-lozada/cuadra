'use client';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { useI18n } from '@/i18n';
import type { SubscriptionPayment } from '@/features/billing/models/subscription-payment.model';

function intervalLabel(interval: string | undefined, t: (key: string) => string) {
  return interval === 'annual' ? t('billing.annualShort') : t('billing.monthly');
}

export function SubscriptionPaymentReviewDialogs({
  approveTarget,
  rejectTarget,
  rejectNotes,
  pending,
  onApproveClose,
  onRejectClose,
  onRejectNotesChange,
  onApprove,
  onReject,
}: {
  approveTarget: SubscriptionPayment | null;
  rejectTarget: SubscriptionPayment | null;
  rejectNotes: string;
  pending: boolean;
  onApproveClose: () => void;
  onRejectClose: () => void;
  onRejectNotesChange: (value: string) => void;
  onApprove: () => void;
  onReject: () => void;
}) {
  const { t, tp } = useI18n();

  return (
    <>
      <Dialog open={Boolean(approveTarget)} onOpenChange={(open) => !open && onApproveClose()}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t('subscription.admin.approveTitle')}</DialogTitle>
            <DialogDescription>
              {approveTarget
                ? tp('subscription.admin.approveMessage', {
                    organization: approveTarget.organization?.name ?? '',
                    plan: approveTarget.plan?.label ?? '',
                    interval: intervalLabel(approveTarget.billingInterval, t),
                    amount: Number(approveTarget.amountUsd).toFixed(2),
                  })
                : ''}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={onApproveClose} disabled={pending}>
              {t('common.cancel')}
            </Button>
            <Button onClick={onApprove} disabled={pending}>
              {pending ? t('common.processing') : t('subscription.admin.approve')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(rejectTarget)} onOpenChange={(open) => !open && onRejectClose()}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t('subscription.admin.rejectTitle')}</DialogTitle>
            <DialogDescription>{t('subscription.admin.rejectMessage')}</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="reject-notes">{t('subscription.admin.rejectReason')}</Label>
            <textarea
              id="reject-notes"
              className="min-h-24 w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm"
              value={rejectNotes}
              onChange={(e) => onRejectNotesChange(e.target.value)}
              placeholder={t('subscription.admin.rejectReasonPlaceholder')}
            />
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={onRejectClose} disabled={pending}>
              {t('common.cancel')}
            </Button>
            <Button variant="destructive" onClick={onReject} disabled={pending}>
              {pending ? t('common.processing') : t('subscription.admin.reject')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
