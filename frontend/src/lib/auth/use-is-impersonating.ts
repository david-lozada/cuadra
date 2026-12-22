'use client';

import { useEffect, useState } from 'react';
import { isImpersonating } from '@/lib/auth/impersonation-session';

/** Client-only impersonation flag. Starts false so SSR and hydration match. */
export function useIsImpersonating(): boolean {
  const [impersonating, setImpersonating] = useState(false);

  useEffect(() => {
    setImpersonating(isImpersonating());
  }, []);

  return impersonating;
}
