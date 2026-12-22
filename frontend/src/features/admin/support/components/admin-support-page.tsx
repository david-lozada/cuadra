'use client';

import { useEffect, useState } from 'react';
import { Headset } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { EmptyState } from '@/components/ui/empty-state';
import { useI18n } from '@/i18n';
import { userFacingApiError } from '@/lib/api/user-facing-api-error';
import {
  applyImpersonationSession,
  openImpersonatedDashboard,
} from '@/lib/auth/impersonation-session';
import { supportAccessService } from '@/features/support-access/services/support-access.service';
import { ActiveSupportGrant } from '@/features/support-access/models/support-access.model';

export default function AdminSupportPage() {
  const { t, tp } = useI18n();
  const [grants, setGrants] = useState<ActiveSupportGrant[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [startingId, setStartingId] = useState<string | null>(null);

  useEffect(() => {
    supportAccessService
      .listActiveGrants()
      .then(setGrants)
      .catch((err) => setError(userFacingApiError(err, t('admin.support.error.load'))))
      .finally(() => setLoading(false));
  }, [t]);

  const start = async (grant: ActiveSupportGrant) => {
    setStartingId(grant.grantId);
    setError('');
    try {
      const result = await supportAccessService.start(grant.userId, grant.organizationId);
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
      openImpersonatedDashboard();
    } catch (err) {
      setError(userFacingApiError(err, t('admin.users.impersonateError')));
      setStartingId(null);
    }
  };

  if (loading) {
    return <p className="text-sm text-muted-foreground">{t('common.loading')}</p>;
  }

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      {grants.length === 0 ? (
        <EmptyState
          icon={Headset}
          title={t('admin.support.empty')}
          description={t('admin.support.emptyHint')}
        />
      ) : (
        <div className="space-y-2">
          {grants.map((grant) => (
            <div
              key={grant.grantId}
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card px-4 py-3"
            >
              <div>
                <div className="font-medium">{grant.userName}</div>
                <div className="text-sm text-muted-foreground">
                  {grant.organizationName}
                  {' · '}
                  {tp('admin.support.expires', {
                    time: new Date(grant.expiresAt).toLocaleString(),
                  })}
                </div>
              </div>
              <Button
                size="sm"
                disabled={startingId === grant.grantId}
                onClick={() => void start(grant)}
              >
                {t('admin.users.impersonate')}
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
