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
import { supportAccessService } from '../services/support-access.service';
import {
  SupportAccessDuration,
  SupportAccessStatus,
} from '../models/support-access.model';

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
  const [status, setStatus] = useState<SupportAccessStatus | null>(null);
  const [duration, setDuration] = useState<SupportAccessDuration>('1h');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  const load = useCallback(async () => {
    setError('');
    try {
      const data = await supportAccessService.getStatus();
      setStatus(data);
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

  return (
    <Card className="neo-raised border-0 shadow-none">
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
        ) : status?.active && status.expiresAt ? (
          <div className="space-y-3">
            <p className="text-sm text-foreground">
              {tp('settings.support.activeUntil', {
                time: formatTimestamp(status.expiresAt),
                remaining: formatRemaining(status.expiresAt, now),
              })}
            </p>
            <Button variant="destructive" onClick={() => void handleRevoke()} disabled={saving}>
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
            <Button onClick={() => void handleGrant()} disabled={saving}>
              {t('settings.support.grant')}
            </Button>
          </div>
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
