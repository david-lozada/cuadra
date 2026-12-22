'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/i18n';
import { supportAccessService } from '../services/support-access.service';
import {
  ImpersonationMeta,
  isImpersonating,
  readImpersonationMeta,
  restoreImpersonationBackup,
} from '@/lib/auth/impersonation-session';

function remainingLabel(expiresAt: string, now: number): string {
  const ms = Math.max(0, new Date(expiresAt).getTime() - now);
  const totalMinutes = Math.ceil(ms / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${Math.max(minutes, 0)}m`;
}

export function ImpersonationBanner() {
  const { t, tp } = useI18n();
  const [meta, setMeta] = useState<ImpersonationMeta | null>(null);
  const [now, setNow] = useState(0);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    if (!isImpersonating()) return;
    setMeta(readImpersonationMeta());
    setNow(Date.now());
  }, []);

  useEffect(() => {
    if (!meta) return;
    const timer = window.setInterval(() => setNow(Date.now()), 15000);
    return () => window.clearInterval(timer);
  }, [meta]);

  if (!meta) return null;

  const leave = async () => {
    setLeaving(true);
    try {
      await supportAccessService.stop();
    } catch {
      // Session may already be revoked; still restore the admin session.
    }
    restoreImpersonationBackup();
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- session restore requires a document navigation
    window.location.href = '/admin/users/';
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 bg-amber-500 px-4 py-2 text-sm font-medium text-black print:hidden">
      <p>
        {tp('support.banner', {
          name: meta.targetName,
          organization: meta.organizationName,
        })}
        {' · '}
        {tp('support.remaining', { remaining: remainingLabel(meta.expiresAt, now) })}
      </p>
      <Button
        size="sm"
        variant="secondary"
        onClick={() => void leave()}
        disabled={leaving}
      >
        {t('support.leave')}
      </Button>
    </div>
  );
}
