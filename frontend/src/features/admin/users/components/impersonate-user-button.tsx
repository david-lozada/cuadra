'use client';

import { Headset } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { useI18n } from '@/i18n';
import { userFacingApiError } from '@/lib/api/user-facing-api-error';
import { applyImpersonationSession } from '@/lib/auth/impersonation-session';
import { supportAccessService } from '@/features/support-access/services/support-access.service';
import { ActiveSupportGrant } from '@/features/support-access/models/support-access.model';
import { AdminUser } from '../models/admin-user.model';

export function ImpersonateUserButton({
  user,
  grant,
  onError,
}: {
  user: AdminUser;
  grant?: ActiveSupportGrant;
  onError: (message: string) => void;
}) {
  const { t } = useI18n();

  const start = async () => {
    if (!grant) return;
    try {
      const result = await supportAccessService.start(user.id, grant.organizationId);
      applyImpersonationSession({
        accessToken: result.accessToken,
        user: result.user,
        organization: result.organization,
        meta: {
          sessionId: result.sessionId,
          targetName: result.impersonation.targetName,
          organizationName: result.impersonation.organizationName,
          expiresAt: result.impersonation.expiresAt,
        },
      });
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- session switch requires a document navigation
      window.location.href = '/dashboard/';
    } catch (err) {
      const message = userFacingApiError(err, t('admin.users.impersonateError'));
      if (message) onError(message);
    }
  };

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span>
          <Button
            variant="ghost"
            size="icon"
            disabled={!grant}
            onClick={() => void start()}
            aria-label={t('admin.users.impersonate')}
          >
            <Headset className="h-4 w-4" />
          </Button>
        </span>
      </TooltipTrigger>
      <TooltipContent>
        {grant ? t('admin.users.impersonate') : t('admin.users.impersonateDisabled')}
      </TooltipContent>
    </Tooltip>
  );
}
