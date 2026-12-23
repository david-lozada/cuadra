'use client';

import { Copy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import type { OrgInvite } from '@/features/users/models/org-invite.model';
import { roleDisplayName } from '@/features/users/lib/role-scope';
import { canManageOrgMember } from '@/lib/auth/roles';
import { useI18n } from '@/i18n';
import { Mail } from 'lucide-react';

interface OrgInvitesPanelProps {
  invites: OrgInvite[];
  loading: boolean;
  actorRole: string;
  onCopy: (invite: OrgInvite) => void;
  onResend: (invite: OrgInvite) => void;
  onRevoke: (invite: OrgInvite) => void;
}

export function OrgInvitesPanel({
  invites,
  loading,
  actorRole,
  onCopy,
  onResend,
  onRevoke,
}: OrgInvitesPanelProps) {
  const { t, locale } = useI18n();

  if (loading) {
    return (
      <div className="space-y-2 rounded-xl border border-border bg-card p-4" aria-busy="true">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-10 w-full" />
        ))}
      </div>
    );
  }

  if (invites.length === 0) {
    return (
      <div className="rounded-xl border border-border bg-card">
        <EmptyState icon={Mail} title={t('users.invitesEmpty')} description={t('users.invitesEmptyHint')} />
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card" data-testid="org-invites-table">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse" aria-label={t('users.invitesTab')}>
          <thead>
            <tr className="bg-muted/40 text-left text-[10.5px] font-semibold uppercase tracking-wide text-muted-foreground">
              <th className="px-2.5 py-2.5">{t('users.field.email')}</th>
              <th className="px-2.5 py-2.5">{t('users.field.role')}</th>
              <th className="px-2.5 py-2.5">{t('users.inviteExpires')}</th>
              <th className="px-2.5 py-2.5" />
            </tr>
          </thead>
          <tbody>
            {invites.map((invite) => {
              const canManage = canManageOrgMember(actorRole, invite.role.slug);
              return (
                <tr key={invite.id} className="border-b border-border/70 last:border-b-0">
                  <td className="h-[46px] px-2.5 text-[12.5px]">{invite.email}</td>
                  <td className="h-[46px] px-2.5 text-[12.5px]">{roleDisplayName(invite.role, t)}</td>
                  <td className="h-[46px] px-2.5 text-[12.5px] text-muted-foreground">
                    {invite.expired
                      ? t('users.inviteExpired')
                      : new Date(invite.expiresAt).toLocaleDateString(locale)}
                  </td>
                  <td className="h-[46px] px-2.5">
                    <div className="flex justify-end gap-1">
                      <Button type="button" variant="ghost" size="sm" onClick={() => onCopy(invite)}>
                        <Copy className="h-3.5 w-3.5" />
                        {t('users.copyLink')}
                      </Button>
                      {canManage && (
                        <>
                          <Button type="button" variant="ghost" size="sm" onClick={() => onResend(invite)}>
                            {t('users.resendInvite')}
                          </Button>
                          <Button type="button" variant="ghost" size="sm" onClick={() => onRevoke(invite)}>
                            {t('users.revokeInvite')}
                          </Button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
