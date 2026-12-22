'use client';

import { useCallback, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { useI18n } from '@/i18n';
import { userFacingApiError } from '@/lib/api/user-facing-api-error';
import { adminUsersService } from '@/features/admin/users/services/admin-users.service';
import { AdminUser } from '@/features/admin/users/models/admin-user.model';
import { supportAccessService } from '@/features/support-access/services/support-access.service';
import { SupportCustomerSelector } from './support-customer-selector';
import { sileo } from 'sileo';

const DURATION_OPTIONS = [60, 120, 240, 1440] as const;

interface RequestSupportAccessDialogProps {
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
}

export function RequestSupportAccessDialog({
  open,
  onClose,
  onCreated,
}: RequestSupportAccessDialogProps) {
  const { t } = useI18n();
  const [selectedUser, setSelectedUser] = useState<AdminUser | null>(null);
  const [reason, setReason] = useState('');
  const [durationMinutes, setDurationMinutes] = useState('60');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const loadCustomers = useCallback(
    ({ search, limit }: { search?: string; limit?: number }) =>
      adminUsersService.list({
        status: 'active',
        search,
        limit: limit ?? 100,
      }),
    [],
  );

  const reset = () => {
    setSelectedUser(null);
    setReason('');
    setDurationMinutes('60');
    setError('');
  };

  const handleOpenChange = (next: boolean) => {
    if (!next) {
      reset();
      onClose();
    }
  };

  const handleSubmit = async () => {
    setError('');
    if (!selectedUser) {
      setError(t('admin.support.selectUser'));
      return;
    }
    if (reason.trim().length < 3) {
      setError(t('admin.support.reasonRequired'));
      return;
    }
    setSaving(true);
    try {
      await supportAccessService.createRequest({
        targetUserId: selectedUser.id,
        reason: reason.trim(),
        durationMinutes: Number(durationMinutes),
        organizationId: selectedUser.organizations?.[0]?.organization.id,
      });
      sileo.success({ description: t('admin.support.requestCreated') });
      reset();
      onCreated();
      onClose();
    } catch (err) {
      setError(userFacingApiError(err, t('admin.support.error.request')));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('admin.support.requestTitle')}</DialogTitle>
          <DialogDescription>{t('admin.support.requestHint')}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          <div className="space-y-2">
            <Label htmlFor="support-user-search">{t('admin.support.searchUser')}</Label>
            {open ? (
              <SupportCustomerSelector
                value={selectedUser}
                onChange={setSelectedUser}
                loadCustomers={loadCustomers}
              />
            ) : null}
          </div>
          <div className="space-y-2">
            <Label htmlFor="support-request-reason">{t('admin.support.reason')}</Label>
            <Input
              id="support-request-reason"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder={t('admin.support.reasonPlaceholder')}
              maxLength={500}
            />
          </div>
          <div className="space-y-2">
            <Label>{t('admin.support.duration')}</Label>
            <Select value={durationMinutes} onValueChange={setDurationMinutes}>
              <SelectTrigger aria-label={t('admin.support.duration')}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {DURATION_OPTIONS.map((minutes) => (
                  <SelectItem key={minutes} value={String(minutes)}>
                    {minutes === 60
                      ? t('admin.support.duration1h')
                      : minutes === 120
                        ? t('admin.support.duration2h')
                        : minutes === 240
                          ? t('admin.support.duration4h')
                          : t('admin.support.duration24h')}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => handleOpenChange(false)}>
            {t('common.cancel')}
          </Button>
          <Button onClick={() => void handleSubmit()} disabled={saving}>
            {t('admin.support.sendRequest')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
