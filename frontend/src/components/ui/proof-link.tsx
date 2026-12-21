'use client';

import { useState, type ReactNode } from 'react';
import { openProof } from '@/lib/api/proof';
import { useI18n } from '@/i18n';
import { cn } from '@/lib/utils';

interface ProofLinkProps {
  path: string;
  children: ReactNode;
  className?: string;
}

export function ProofLink({ path, children, className }: ProofLinkProps) {
  const { t } = useI18n();
  const [failed, setFailed] = useState(false);

  return (
    <span className="inline-flex flex-col items-start gap-1">
      <button
        type="button"
        className={cn(
          'text-primary hover:underline inline-flex items-center gap-1',
          className,
        )}
        onClick={() => {
          setFailed(false);
          void Promise.resolve(openProof(path)).catch(() => setFailed(true));
        }}
      >
        {children}
      </button>
      {failed && (
        <span className="text-xs text-destructive">{t('common.error.openProof')}</span>
      )}
    </span>
  );
}
