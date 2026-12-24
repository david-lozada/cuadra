'use client';

import { useEffect, useId, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useI18n } from '@/i18n';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
  loading?: boolean;
  confirmationPhrase?: string;
  confirmationPrompt?: string;
  confirmationPlaceholder?: string;
  confirmationResetKey?: string | number | null;
}

function matchesConfirmationPhrase(value: string, phrase: string) {
  return value.trim().toLowerCase() === phrase.trim().toLowerCase();
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
  loading,
  confirmationPhrase,
  confirmationPrompt,
  confirmationPlaceholder,
  confirmationResetKey,
}: ConfirmDialogProps) {
  const { t } = useI18n();
  const inputId = useId();
  const [confirmationValue, setConfirmationValue] = useState('');
  const requiresTypedConfirmation = Boolean(confirmationPhrase);
  const typedConfirmationMatches =
    !confirmationPhrase || matchesConfirmationPhrase(confirmationValue, confirmationPhrase);

  useEffect(() => {
    setConfirmationValue('');
  }, [open, confirmationPhrase, confirmationResetKey]);

  const handleConfirm = () => {
    if (!typedConfirmationMatches) return;
    onConfirm();
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onCancel()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{message}</DialogDescription>
        </DialogHeader>
        {requiresTypedConfirmation && (
          <div className="space-y-2">
            <Label htmlFor={inputId}>{confirmationPrompt}</Label>
            <Input
              id={inputId}
              value={confirmationValue}
              onChange={(e) => setConfirmationValue(e.target.value)}
              placeholder={confirmationPlaceholder}
              autoComplete="off"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              disabled={loading}
            />
          </div>
        )}
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onCancel} disabled={loading}>
            {cancelLabel || t('common.cancel')}
          </Button>
          <Button
            variant="destructive"
            data-form-submit=""
            onClick={handleConfirm}
            disabled={loading || !typedConfirmationMatches}
          >
            {loading ? t('common.processing') : (confirmLabel || t('common.confirm'))}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
