'use client';

import { useEffect, useMemo, useState } from 'react';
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
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [query, setQuery] = useState('');
  const [targetUserId, setTargetUserId] = useState('');
  const [reason, setReason] = useState('');
  const [durationMinutes, setDurationMinutes] = useState('60');
  const [error, setError] = useState('');
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setLoadingUsers(true);
    setError('');
    adminUsersService
      .getAll('active', undefined, 100)
      .then(setUsers)
      .catch((err) => setError(userFacingApiError(err, t('admin.support.error.request'))))
      .finally(() => setLoadingUsers(false));
  }, [open, t]);

  const filteredUsers = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return users;
    return users.filter((user) => {
      const haystack = `${user.firstName} ${user.lastName} ${user.email} ${user.userName}`.toLowerCase();
      return haystack.includes(needle);
    });
  }, [query, users]);

  const reset = () => {
    setQuery('');
    setTargetUserId('');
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
    if (!targetUserId) {
      setError(t('admin.support.selectUser'));
      return;
    }
    if (reason.trim().length < 3) {
      setError(t('admin.support.reasonRequired'));
      return;
    }
    const selected = users.find((user) => user.id === targetUserId);
    setSaving(true);
    try {
      await supportAccessService.createRequest({
        targetUserId,
        reason: reason.trim(),
        durationMinutes: Number(durationMinutes),
        organizationId: selected?.organizations?.[0]?.organization.id,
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
            <Input
              id="support-user-search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t('admin.support.searchPlaceholder')}
              autoFocus
            />
          </div>
          <div className="space-y-2">
            <Label>{t('admin.support.selectUser')}</Label>
            <Select value={targetUserId} onValueChange={setTargetUserId}>
              <SelectTrigger aria-label={t('admin.support.selectUser')}>
                <SelectValue placeholder={t('admin.support.selectUser')} />
              </SelectTrigger>
              <SelectContent>
                {loadingUsers ? (
                  <SelectItem value="__loading" disabled>
                    {t('common.loading')}
                  </SelectItem>
                ) : filteredUsers.length === 0 ? (
                  <SelectItem value="__empty" disabled>
                    {t('admin.support.noUsers')}
                  </SelectItem>
                ) : (
                  filteredUsers.map((user) => (
                    <SelectItem key={user.id} value={user.id}>
                      {`${user.firstName} ${user.lastName}`.trim()} · {user.email}
                    </SelectItem>
                  ))
                )}
              </SelectContent>
            </Select>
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
