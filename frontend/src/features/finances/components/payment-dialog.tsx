'use client';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useI18n } from '@/i18n';
import { formatMoney } from '@/features/dashboard/lib/format-money';
import { CollectionAccountInstructions } from '@/features/settings/payments/components/collection-account-instructions';

interface PaymentDialogProps {
  open: boolean;
  title: string;
  partyName: string;
  balance: number;
  amount: string;
  note: string;
  error: string;
  pending: boolean;
  confirmLabel: string;
  amountLabel: string;
  noteLabel: string;
  notePlaceholder: string;
  amountId: string;
  noteId: string;
  showCollectionAccounts?: boolean;
  onOpenChange: (open: boolean) => void;
  onAmountChange: (value: string) => void;
  onNoteChange: (value: string) => void;
  onConfirm: () => void;
  onRemind?: () => void;
  remindLabel?: string;
}

export function PaymentDialog({
  open,
  title,
  partyName,
  balance,
  amount,
  note,
  error,
  pending,
  confirmLabel,
  amountLabel,
  noteLabel,
  notePlaceholder,
  amountId,
  noteId,
  showCollectionAccounts = false,
  onOpenChange,
  onAmountChange,
  onNoteChange,
  onConfirm,
  onRemind,
  remindLabel,
}: PaymentDialogProps) {
  const { t } = useI18n();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            {partyName} · {formatMoney(balance)}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          <div className="space-y-2">
            <Label htmlFor={amountId}>{amountLabel}</Label>
            <Input
              id={amountId}
              type="number"
              min={0.01}
              step="0.01"
              autoFocus
              value={amount}
              onChange={(e) => onAmountChange(e.target.value)}
            />
          </div>
          {showCollectionAccounts && (
            <CollectionAccountInstructions method="all" />
          )}
          <div className="space-y-2">
            <Label htmlFor={noteId}>{noteLabel}</Label>
            <Input
              id={noteId}
              value={note}
              onChange={(e) => onNoteChange(e.target.value)}
              placeholder={notePlaceholder}
            />
          </div>
          <div className="flex justify-end gap-2">
            {onRemind && (
              <Button type="button" variant="outline" onClick={onRemind}>
                {remindLabel}
              </Button>
            )}
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              {t('common.cancel')}
            </Button>
            <Button onClick={onConfirm} disabled={pending}>
              {pending ? t('common.saving') : confirmLabel}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
