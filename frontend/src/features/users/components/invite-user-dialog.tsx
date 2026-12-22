'use client';

import { useState } from 'react';
import { Copy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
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
import type { Role } from '@/features/roles/models/role.model';
import { roleDisplayName } from '@/features/users/lib/role-scope';
import { orgInviteService } from '@/features/users/services/org-invite.service';
import {
  CompanyMultiSelect,
  type CompanyOption,
} from '@/features/users/components/company-multi-select';
import { userFacingApiError } from '@/lib/api/user-facing-api-error';
import { useI18n } from '@/i18n';
import { sileo } from 'sileo';

interface InviteUserDialogProps {
  open: boolean;
  roles: Role[];
  companies?: CompanyOption[];
  onClose: () => void;
  onCreated: () => void;
}

export function InviteUserDialog({
  open,
  roles,
  companies = [],
  onClose,
  onCreated,
}: InviteUserDialogProps) {
  const { t } = useI18n();
  const [email, setEmail] = useState('');
  const [roleId, setRoleId] = useState('');
  const [companyIds, setCompanyIds] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [inviteUrl, setInviteUrl] = useState('');

  const reset = () => {
    setEmail('');
    setRoleId(roles[roles.length - 1]?.id ?? '');
    setCompanyIds(companies.map((company) => company.id));
    setError('');
    setInviteUrl('');
  };

  const handleOpenChange = (next: boolean) => {
    if (!next) {
      reset();
      onClose();
    }
  };

  const handleSubmit = async () => {
    setError('');
    if (!email.trim() || !roleId) {
      setError(t('users.error.required'));
      return;
    }
    setSaving(true);
    try {
      const selectedRole = roles.find((role) => role.id === roleId);
      const created = await orgInviteService.create({
        email: email.trim(),
        roleId,
        ...(selectedRole?.slug !== 'executive' ? { companyIds } : {}),
      });
      setInviteUrl(created.inviteUrl);
      sileo.success({
        description: created.emailSent ? t('users.inviteCreated') : t('apiError.USER.INVITE_CREATED'),
      });
      onCreated();
    } catch (err) {
      setError(userFacingApiError(err, t('users.error.save')));
    } finally {
      setSaving(false);
    }
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      sileo.success({ description: t('users.linkCopied') });
    } catch {
      sileo.error({ description: t('users.error.save') });
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next && !roleId) setRoleId(roles[roles.length - 1]?.id ?? '');
        handleOpenChange(next);
      }}
    >
      <DialogContent className="max-w-md">
        <DialogTitle>{t('users.invite')}</DialogTitle>
        <DialogDescription>{t('users.inviteHint')}</DialogDescription>
        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        {inviteUrl ? (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">{t('users.inviteLinkHint')}</p>
            <div className="flex gap-2">
              <Input value={inviteUrl} readOnly className="h-10" />
              <Button type="button" variant="outline" onClick={() => void copyLink()}>
                <Copy className="h-4 w-4" />
                {t('users.copyLink')}
              </Button>
            </div>
            <Button type="button" className="w-full" onClick={() => handleOpenChange(false)}>
              {t('common.close')}
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="invite-email">{t('users.field.email')}</Label>
              <Input
                id="invite-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoFocus
              />
            </div>
            <div className="space-y-2">
              <Label>{t('users.field.role')}</Label>
              <Select value={roleId} onValueChange={setRoleId}>
                <SelectTrigger>
                  <SelectValue placeholder={t('users.field.role')} />
                </SelectTrigger>
                <SelectContent>
                  {roles.map((role) => (
                    <SelectItem key={role.id} value={role.id}>
                      {roleDisplayName(role, t)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {roles.find((role) => role.id === roleId)?.slug !== 'executive' && (
              <CompanyMultiSelect
                companies={companies}
                value={companyIds}
                onChange={setCompanyIds}
              />
            )}
            <Button type="button" className="w-full" disabled={saving} onClick={() => void handleSubmit()}>
              {t('users.invite')}
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
