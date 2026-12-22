'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { Check, KeyRound, Trash2, X } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import type { Role } from '@/features/roles/models/role.model';
import type { CreateUserRequest, User } from '@/features/users/models/user.model';
import { roleDescription, roleDisplayName } from '@/features/users/lib/role-scope';
import { userFullName, userInitials } from '@/features/users/lib/user-display';
import {
  CompanyMultiSelect,
  type CompanyOption,
} from '@/features/users/components/company-multi-select';
import { useI18n } from '@/i18n';

export type UserFormState = CreateUserRequest & { isActive?: boolean };

interface UserFormDialogProps {
  open: boolean;
  user: User | null;
  formData: UserFormState;
  roles: Role[];
  companies?: CompanyOption[];
  error: string;
  saving: boolean;
  canRemove: boolean;
  canPermanentDelete?: boolean;
  focusPassword?: boolean;
  onChange: (next: UserFormState) => void;
  onClose: () => void;
  onSave: () => void;
  onRemove: () => void;
  onPermanentDelete?: () => void;
}

export function UserFormDialog({
  open,
  user,
  formData,
  roles,
  companies = [],
  error,
  saving,
  canRemove,
  canPermanentDelete = false,
  focusPassword,
  onChange,
  onClose,
  onSave,
  onRemove,
  onPermanentDelete,
}: UserFormDialogProps) {
  const { t, tp } = useI18n();
  const passwordRef = useRef<HTMLInputElement>(null);
  const firstNameRef = useRef<HTMLInputElement>(null);
  const onSaveRef = useRef(onSave);
  const isEdit = !!user;

  useEffect(() => {
    onSaveRef.current = onSave;
  }, [onSave]);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => {
      if (focusPassword) passwordRef.current?.focus();
      else firstNameRef.current?.focus();
    }, 20);
    return () => window.clearTimeout(timer);
  }, [open, focusPassword]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
        event.preventDefault();
        onSaveRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="flex max-h-[min(92vh,760px)] w-full max-w-[540px] flex-col gap-0 overflow-hidden rounded-[14px] border-border bg-card p-0 sm:max-w-[540px]"
      >
        <div className="flex items-center gap-3 border-b border-border px-5 py-4">
          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-border bg-muted text-[13px] font-bold text-primary">
            {isEdit ? userInitials(user) : '+'}
          </div>
          <div className="min-w-0">
            <DialogTitle className="font-heading text-[17px] font-bold">
              {isEdit ? t('users.edit') : t('users.new')}
            </DialogTitle>
            <DialogDescription className="mt-0.5 truncate text-[12.5px] text-muted-foreground">
              {isEdit ? (
                <>
                  {userFullName(user)} · <span className="font-mono">@{user.userName}</span>
                </>
              ) : (
                t('users.newHint')
              )}
            </DialogDescription>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="ml-auto grid h-7 w-7 place-items-center rounded-md border border-border text-muted-foreground"
            aria-label={t('common.close')}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-5 py-4">
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <Field label={t('users.field.firstName')}>
              <Input
                ref={firstNameRef}
                value={formData.firstName}
                onChange={(e) => onChange({ ...formData, firstName: e.target.value })}
                className="h-9 rounded-lg bg-background"
              />
            </Field>
            <Field label={t('users.field.lastName')}>
              <Input
                value={formData.lastName}
                onChange={(e) => onChange({ ...formData, lastName: e.target.value })}
                className="h-9 rounded-lg bg-background"
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <Field label={t('users.field.userName')}>
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-muted-foreground">@</span>
                <Input
                  value={formData.userName}
                  onChange={(e) => onChange({ ...formData, userName: e.target.value.replace(/^@/, '') })}
                  disabled={isEdit}
                  className="h-9 rounded-lg bg-background pl-7 font-mono"
                />
              </div>
            </Field>
            <Field label={t('users.field.email')}>
              <Input
                type="email"
                value={formData.email}
                onChange={(e) => onChange({ ...formData, email: e.target.value })}
                className="h-9 rounded-lg bg-background"
              />
            </Field>
          </div>

          <Field
            label={t('users.field.password')}
            hint={isEdit ? t('users.passwordKeep') : undefined}
          >
            <div className="relative">
              <Input
                ref={passwordRef}
                type="password"
                value={formData.password}
                onChange={(e) => onChange({ ...formData, password: e.target.value })}
                className="h-9 rounded-lg bg-background pr-28"
                autoComplete={isEdit ? 'new-password' : 'new-password'}
              />
              {isEdit && (
                <span className="pointer-events-none absolute right-3 top-1/2 flex -translate-y-1/2 items-center gap-1 text-[11.5px] text-primary">
                  <KeyRound className="h-3.5 w-3.5" />
                  {t('users.resetPassword')}
                </span>
              )}
            </div>
          </Field>

          <div>
            <div className="mb-1.5 text-[11.5px] font-medium text-muted-foreground">{t('users.field.role')}</div>
            <div className="flex flex-col gap-1.5" role="radiogroup" aria-label={t('users.field.role')}>
              {roles.map((role) => {
                const selected = formData.idRole === role.id;
                return (
                  <button
                    key={role.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => onChange({ ...formData, idRole: role.id })}
                    className={`flex items-center gap-2.5 rounded-lg border px-2.5 py-2 text-left text-[12.5px] ${
                      selected
                        ? 'border-primary/60 bg-primary/[0.07]'
                        : 'border-border bg-background'
                    }`}
                  >
                    <span
                      className={`relative h-[15px] w-[15px] shrink-0 rounded-full border-[1.5px] ${
                        selected ? 'border-primary' : 'border-muted-foreground/50'
                      }`}
                    >
                      {selected && <span className="absolute inset-[3px] rounded-full bg-primary" />}
                    </span>
                    <b className="shrink-0 font-semibold">{roleDisplayName(role, t)}</b>
                    <span className="min-w-0 truncate text-[11.5px] text-muted-foreground">
                      {roleDescription(role, t)}
                    </span>
                    <span className="ml-auto shrink-0 text-[11px] tabular-nums text-muted-foreground">
                      N{role.level}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {formData.idRole &&
            roles.find((role) => role.id === formData.idRole)?.slug !== 'executive' && (
              <CompanyMultiSelect
                companies={companies}
                value={formData.companyIds ?? []}
                onChange={(companyIds) => onChange({ ...formData, companyIds })}
              />
            )}

          <div className="flex items-center justify-between gap-3 rounded-[9px] border border-border bg-background px-3 py-2.5">
            <div>
              <div className="text-[12.5px] font-semibold">{t('users.activeTitle')}</div>
              <div className="mt-0.5 text-[11.5px] text-muted-foreground">{t('users.activeHint')}</div>
            </div>
            <Switch
              checked={formData.isActive ?? true}
              onCheckedChange={(checked) => onChange({ ...formData, isActive: checked })}
            />
          </div>

          {isEdit && canRemove && (
            <div className="flex items-center gap-3 rounded-[9px] border border-destructive/30 bg-destructive/[0.04] px-3 py-2.5">
              <div className="min-w-0 flex-1">
                <div className="text-[12.5px] font-semibold text-destructive">{t('users.delete')}</div>
                <div className="mt-0.5 text-[11.5px] text-muted-foreground">{t('users.removeHint')}</div>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-[26px] rounded-[7px] border-destructive/35 bg-destructive/[0.06] px-2 text-[11.5px] text-destructive hover:bg-destructive/10"
                onClick={onRemove}
              >
                <Trash2 className="h-3.5 w-3.5" />
                {t('users.removeAction')}
              </Button>
            </div>
          )}

          {isEdit && canPermanentDelete && onPermanentDelete && (
            <div className="flex items-center gap-3 rounded-[9px] border border-destructive/30 bg-destructive/[0.04] px-3 py-2.5">
              <div className="min-w-0 flex-1">
                <div className="text-[12.5px] font-semibold text-destructive">{t('users.permanentDelete')}</div>
                <div className="mt-0.5 text-[11.5px] text-muted-foreground">{tp('users.permanentDeleteConfirm', { name: user ? userFullName(user) : '' })}</div>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-[26px] rounded-[7px] border-destructive/35 bg-destructive/[0.06] px-2 text-[11.5px] text-destructive hover:bg-destructive/10"
                onClick={onPermanentDelete}
              >
                <Trash2 className="h-3.5 w-3.5" />
                {t('users.permanentDelete')}
              </Button>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 border-t border-border bg-muted/30 px-5 py-3">
          <span className="hidden text-[11.5px] text-muted-foreground sm:inline">{t('users.modalHint')}</span>
          <Button type="button" variant="outline" className="ml-auto h-8 rounded-lg" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button type="button" className="h-8 rounded-lg" onClick={onSave} disabled={saving}>
            <Check className="h-3.5 w-3.5" />
            {saving ? t('common.saving') : isEdit ? t('users.saveChanges') : t('common.save')}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between">
        <Label className="text-[11.5px] font-medium text-muted-foreground">{label}</Label>
        {hint && <em className="text-[11.5px] not-italic text-muted-foreground/80">{hint}</em>}
      </div>
      {children}
    </div>
  );
}
