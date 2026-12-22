'use client';

import { useCallback, useEffect, useState } from 'react';
import { Headset } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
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
import { useIsImpersonating } from '@/lib/auth/use-is-impersonating';
import { sileo } from 'sileo';
import { supportAccessService } from '../services/support-access.service';
import {
  SupportAccessDuration,
  SupportAccessPendingRequest,
  SupportAccessStatus,
} from '../models/support-access.model';
import { formatSupportDurationMinutes } from '../lib/format-duration';

function formatRemaining(expiresAt: string, now: number): string {
  const ms = Math.max(0, new Date(expiresAt).getTime() - now);
  const totalMinutes = Math.floor(ms / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

function formatTimestamp(value: string): string {
  return value.replace('T', ' ').replace(/\.\d+Z$/, ' UTC');
}

export function SupportAccessCard() {
  const { t, tp } = useI18n();
  const impersonating = useIsImpersonating();
  const [status, setStatus] = useState<SupportAccessStatus | null>(null);
  const [duration, setDuration] = useState<SupportAccessDuration>('1h');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [respondingId, setRespondingId] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const load = useCallback(async () => {
    setError('');
    try {
      const data = await supportAccessService.getStatus();
      setStatus({
        ...data,
        pendingRequests: data.pendingRequests ?? [],
        history: data.history ?? [],
      });
    } catch (err) {
      setError(userFacingApiError(err, t('settings.support.error.load')));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!status?.active) return;
    const timer = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, [status?.active]);

  const handleGrant = async () => {
    setSaving(true);
    setError('');
    try {
      await supportAccessService.grant(duration);
      await load();
    } catch (err) {
      setError(userFacingApiError(err, t('settings.support.error.save')));
    } finally {
      setSaving(false);
    }
  };

  const handleRevoke = async () => {
    setSaving(true);
    setError('');
    try {
      await supportAccessService.revoke();
      await load();
    } catch (err) {
      setError(userFacingApiError(err, t('settings.support.error.save')));
    } finally {
      setSaving(false);
    }
  };

  const handleApprove = async (request: SupportAccessPendingRequest) => {
    setRespondingId(request.id);
    setError('');
    try {
      await supportAccessService.approveRequest(request.id);
      sileo.success({ description: t('settings.support.requestAccepted') });
      await load();
    } catch (err) {
      setError(userFacingApiError(err, t('settings.support.error.respond')));
    } finally {
      setRespondingId(null);
    }
  };

  const handleReject = async (request: SupportAccessPendingRequest) => {
    setRespondingId(request.id);
    setError('');
    try {
      await supportAccessService.rejectRequest(request.id);
      sileo.success({ description: t('settings.support.requestRejected') });
      await load();
    } catch (err) {
      setError(userFacingApiError(err, t('settings.support.error.respond')));
    } finally {
      setRespondingId(null);
    }
  };

  const pendingRequests = status?.pendingRequests ?? [];

  return (
    <Card className="neo-raised border-0 shadow-none" id="support-access">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-foreground">
          <Headset className="h-5 w-5 text-primary" />
          {t('settings.support.title')}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground">{t('settings.support.description')}</p>
        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        {loading ? (
          <p className="text-sm text-muted-foreground">{t('common.loading')}</p>
        ) : (
          <>
            {pendingRequests.length > 0 && (
              <div className="space-y-3 rounded-lg border border-border bg-muted/30 p-4">
                <div>
                  <p className="text-sm font-medium text-foreground">
                    {t('settings.support.requestsTitle')}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {t('settings.support.requestsHint')}
                  </p>
                </div>
                {pendingRequests.map((request) => (
                  <div key={request.id} className="space-y-2 rounded-md border border-border bg-card p-3">
                    <p className="text-sm font-medium text-foreground">
                      {tp('settings.support.requestFrom', { name: request.requester.name })}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {tp('settings.support.requestReason', { reason: request.reason })}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {tp('settings.support.requestDuration', {
                        duration: formatSupportDurationMinutes(request.durationMinutes, tp),
                      })}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {tp('settings.support.requestExpires', {
                        time: formatTimestamp(request.expiresAt),
                      })}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        disabled={impersonating || respondingId === request.id}
                        onClick={() => void handleApprove(request)}
                      >
                        {t('settings.support.accept')}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={impersonating || respondingId === request.id}
                        onClick={() => void handleReject(request)}
                      >
                        {t('settings.support.reject')}
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {status?.active && status.expiresAt ? (
              <div className="space-y-3">
                <p className="text-sm text-foreground">
                  {tp('settings.support.activeUntil', {
                    time: formatTimestamp(status.expiresAt),
                    remaining: formatRemaining(status.expiresAt, now),
                  })}
                </p>
                <Button
                  variant="destructive"
                  onClick={() => void handleRevoke()}
                  disabled={saving || impersonating}
                >
                  {t('settings.support.revoke')}
                </Button>
              </div>
            ) : (
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                <div className="space-y-2">
                  <Label>{t('settings.support.duration')}</Label>
                  <Select
                    value={duration}
                    onValueChange={(value) => setDuration(value as SupportAccessDuration)}
                  >
                    <SelectTrigger className="w-48" aria-label={t('settings.support.duration')}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="1h">{t('settings.support.duration1h')}</SelectItem>
                      <SelectItem value="4h">{t('settings.support.duration4h')}</SelectItem>
                      <SelectItem value="24h">{t('settings.support.duration24h')}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <Button onClick={() => void handleGrant()} disabled={saving || impersonating}>
                  {t('settings.support.grant')}
                </Button>
              </div>
            )}
          </>
        )}

        <div className="space-y-2">
          <p className="text-sm font-medium text-foreground">{t('settings.support.history')}</p>
          {!status?.history.length ? (
            <p className="text-sm text-muted-foreground">{t('settings.support.historyEmpty')}</p>
          ) : (
            <ul className="space-y-1">
              {status.history.map((item) => (
                <li key={item.id} className="text-sm text-muted-foreground">
                  {tp('settings.support.historyItem', {
                    name: item.admin.name,
                    time: formatTimestamp(item.startedAt),
                  })}
                </li>
              ))}
            </ul>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
