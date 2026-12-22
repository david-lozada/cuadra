'use client';

import { useCallback, useEffect, useState } from 'react';
import { Headset } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { EmptyState } from '@/components/ui/empty-state';
import { useI18n } from '@/i18n';
import { userFacingApiError } from '@/lib/api/user-facing-api-error';
import {
  applyImpersonationSession,
  openImpersonatedDashboard,
} from '@/lib/auth/impersonation-session';
import { supportAccessService } from '@/features/support-access/services/support-access.service';
import {
  ActiveSupportGrant,
  AdminSupportAccessRequest,
  SupportAccessRequestStatus,
} from '@/features/support-access/models/support-access.model';
import { formatSupportDurationMinutes } from '@/features/support-access/lib/format-duration';
import { RequestSupportAccessDialog } from './request-support-access-dialog';
import { sileo } from 'sileo';

function statusVariant(
  status: SupportAccessRequestStatus,
): 'warning' | 'default' | 'secondary' | 'destructive' | 'outline' {
  if (status === 'pending') return 'warning';
  if (status === 'approved') return 'default';
  if (status === 'rejected' || status === 'cancelled') return 'destructive';
  return 'outline';
}

export default function AdminSupportPage() {
  const { t, tp } = useI18n();
  const [grants, setGrants] = useState<ActiveSupportGrant[]>([]);
  const [requests, setRequests] = useState<AdminSupportAccessRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [startingId, setStartingId] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try {
      const [nextGrants, nextRequests] = await Promise.all([
        supportAccessService.listActiveGrants(),
        supportAccessService.listRequests(),
      ]);
      setGrants(nextGrants);
      setRequests(nextRequests);
    } catch (err) {
      setError(userFacingApiError(err, t('admin.support.error.load')));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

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

  const cancel = async (request: AdminSupportAccessRequest) => {
    setCancellingId(request.id);
    setError('');
    try {
      await supportAccessService.cancelRequest(request.id);
      sileo.success({ description: t('admin.support.requestCancelled') });
      await load();
    } catch (err) {
      setError(userFacingApiError(err, t('admin.support.error.cancel')));
    } finally {
      setCancellingId(null);
    }
  };

  if (loading) {
    return <p className="text-sm text-muted-foreground">{t('common.loading')}</p>;
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-end gap-3">
        <Button onClick={() => setDialogOpen(true)}>{t('admin.support.requestAccess')}</Button>
      </div>
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <section className="space-y-3">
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
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-medium text-foreground">{t('admin.support.requestsTitle')}</h2>
        {requests.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('admin.support.requestsEmpty')}</p>
        ) : (
          <div className="space-y-2">
            {requests.map((request) => (
              <div
                key={request.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card px-4 py-3"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{request.targetUser.name}</span>
                    <Badge variant={statusVariant(request.status)}>
                      {t(`admin.support.status.${request.status}`)}
                    </Badge>
                  </div>
                  <div className="text-sm text-muted-foreground">
                    {request.targetUser.email}
                    {' · '}
                    {formatSupportDurationMinutes(request.durationMinutes, tp, 'admin.support')}
                    {' · '}
                    {request.reason}
                  </div>
                </div>
                {request.status === 'pending' && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={cancellingId === request.id}
                    onClick={() => void cancel(request)}
                  >
                    {t('admin.support.cancelRequest')}
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      <RequestSupportAccessDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        onCreated={() => void load()}
      />
    </div>
  );
}
