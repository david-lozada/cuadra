'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { useI18n } from '@/i18n';
import { companyService } from '@/features/companies/services/company.service';
import { userService } from '@/features/users/services/user.service';
import type { User } from '@/features/users/models/user.model';
import { userFacingApiError } from '@/lib/api/user-facing-api-error';
import { sileo } from 'sileo';

interface UserCompaniesDialogProps {
  user: User | null;
  open: boolean;
  onClose: () => void;
}

export function UserCompaniesDialog({
  user,
  open,
  onClose,
}: UserCompaniesDialogProps) {
  const { t } = useI18n();
  const [companies, setCompanies] = useState<Array<{ id: string; name: string }>>(
    [],
  );
  const [selected, setSelected] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open || !user) return;
    setError('');
    void Promise.all([companyService.getAll(), userService.getCompanies(user.id)])
      .then(([all, assigned]) => {
        setCompanies(all.map((row) => ({ id: row.id, name: row.name })));
        setSelected(assigned.map((row) => row.companyId));
      })
      .catch((err) => {
        setError(userFacingApiError(err, t('users.error.load')));
      });
  }, [open, user, t]);

  const toggle = (id: string) => {
    setSelected((current) =>
      current.includes(id)
        ? current.filter((value) => value !== id)
        : [...current, id],
    );
  };

  const save = async () => {
    if (!user) return;
    setSaving(true);
    setError('');
    try {
      await userService.setCompanies(user.id, selected, selected[0]);
      sileo.success({ description: t('users.companiesSaved') });
      onClose();
    } catch (err) {
      setError(userFacingApiError(err, t('users.error.save')));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('users.assignCompanies')}</DialogTitle>
          <DialogDescription>{t('users.assignCompaniesHint')}</DialogDescription>
        </DialogHeader>
        {error && <p className="text-sm text-destructive">{error}</p>}
        <div className="space-y-2">
          {companies.map((company) => (
            <div
              key={company.id}
              className="flex items-center justify-between gap-2 text-sm"
            >
              <Label>{company.name}</Label>
              <Switch
                checked={selected.includes(company.id)}
                onCheckedChange={() => toggle(company.id)}
              />
            </div>
          ))}
          {companies.length === 0 && (
            <p className="text-sm text-muted-foreground">
              {t('users.noCompanies')}
            </p>
          )}
        </div>
        <Button onClick={() => void save()} disabled={saving} className="w-full">
          {saving ? t('common.saving') : t('common.save')}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
