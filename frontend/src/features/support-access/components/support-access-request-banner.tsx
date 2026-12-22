'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/i18n';
import { useIsImpersonating } from '@/lib/auth/use-is-impersonating';
import { supportAccessService } from '../services/support-access.service';
import { SupportAccessPendingRequest } from '../models/support-access.model';

export function SupportAccessRequestBanner() {
  const { t, tp } = useI18n();
  const impersonating = useIsImpersonating();
  const [request, setRequest] = useState<SupportAccessPendingRequest | null>(null);

  useEffect(() => {
    if (impersonating) {
      setRequest(null);
      return;
    }
    let cancelled = false;
    supportAccessService
      .getStatus()
      .then((status) => {
        if (!cancelled) {
          setRequest(status.pendingRequests?.[0] ?? null);
        }
      })
      .catch(() => {
        if (!cancelled) setRequest(null);
      });
    return () => {
      cancelled = true;
    };
  }, [impersonating]);

  if (!request || impersonating) return null;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-muted px-4 py-2 text-sm text-foreground print:hidden">
      <p>{tp('support.requestBanner', { name: request.requester.name })}</p>
      <Button size="sm" variant="outline" asChild>
        <Link href="/settings/#support-access">{t('support.requestBannerAction')}</Link>
      </Button>
    </div>
  );
}
