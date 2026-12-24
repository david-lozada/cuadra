'use client';

import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useI18n } from '@/i18n';
import { whatsappDigits } from '@/lib/whatsapp';

interface CxcPhonePromptDialogProps {
  open: boolean;
  phone: string;
  onPhoneChange: (phone: string) => void;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
}

export function CxcPhonePromptDialog({
  open,
  phone,
  onPhoneChange,
  onOpenChange,
  onConfirm,
}: CxcPhonePromptDialogProps) {
  const { t } = useI18n();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('finances.reminder.whatsapp')}</DialogTitle>
          <DialogDescription>{t('finances.reminder.phoneHint')}</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-2">
            <Label htmlFor="cxc-whatsapp-phone">{t('finances.reminder.phoneLabel')}</Label>
            <Input
              id="cxc-whatsapp-phone"
              value={phone}
              onChange={(event) => onPhoneChange(event.target.value)}
              placeholder={t('finances.reminder.phonePlaceholder')}
              autoFocus
            />
          </div>
          <Button
            type="button"
            className="w-full"
            disabled={!whatsappDigits(phone)}
            onClick={onConfirm}
          >
            {t('finances.reminder.phoneConfirm')}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
