'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowLeft } from 'lucide-react';
import { useAuth } from '@/providers/auth-provider';
import { useUiStore } from '@/stores/ui-store';
import { useI18n } from '@/i18n';
import LoginForm from '@/features/auth/components/login-form';
import { isPlatformUser, postLoginPath } from '@/lib/auth/post-login-path';
import { safeInternalRedirect } from '@/lib/auth/safe-redirect';
import { CuadraLogo } from '@/components/brand/cuadra-logo';

function LoginPageInner() {
  const { isAuthenticated, isLoading, user, organizations } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { t } = useI18n();
  const reduceMotion = useReducedMotion();
  const [checkingBootstrap, setCheckingBootstrap] = useState(true);

  useEffect(() => {
    const checkBootstrap = async () => {
      try {
        const res = await fetch('/api/bootstrap/status');
        const json = await res.json();
        if (json.data?.requiresSetup) {
          router.replace('/setup');
          return;
        }
      } catch {
        // If bootstrap endpoint fails, proceed to login normally
      }
      setCheckingBootstrap(false);
    };
    checkBootstrap();
  }, [router]);

  useEffect(() => {
    if (checkingBootstrap) return;
    if (!isLoading && isAuthenticated) {
      if (isPlatformUser(user)) {
        router.replace(postLoginPath(user, organizations));
        return;
      }
      const redirect = safeInternalRedirect(searchParams.get('redirect'));
      if (redirect) {
        router.replace(redirect);
        return;
      }
      const savedOrgId = localStorage.getItem('currentOrgId');
      const lastPath = useUiStore.getState().lastVisitedPath;
      useUiStore.getState().clearLastVisitedPath();
      const target = savedOrgId && lastPath ? lastPath : savedOrgId ? '/dashboard' : postLoginPath(user, organizations);
      router.replace(target);
    }
  }, [isLoading, isAuthenticated, checkingBootstrap, router, user, organizations, searchParams]);

  if (isLoading || checkingBootstrap) {
    return <div className="min-h-screen bg-background" aria-busy="true" />;
  }

  const fadeUp = (delay: number) =>
    reduceMotion
      ? { initial: false as const, animate: { opacity: 1 }, transition: { duration: 0 } }
      : {
          initial: { opacity: 0.01, y: 20 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.5, delay, ease: [0.22, 1, 0.36, 1] as const },
        };

  return (
    <div className="marketing min-h-screen bg-background font-heading text-foreground antialiased">
      <div className="mx-auto grid min-h-screen max-w-6xl items-center gap-10 px-4 py-12 sm:px-6 lg:grid-cols-2 lg:gap-14 lg:px-10">
        <div>
          <motion.div {...fadeUp(0.05)}>
            <Link
              href="/"
              className="neo-raised neo-press mb-8 inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground"
            >
              <ArrowLeft className="size-4" aria-hidden />
              {t('common.back')}
            </Link>
          </motion.div>

          <motion.div className="mb-3" {...fadeUp(0.12)}>
            <CuadraLogo variant="full" size={32} theme="auto" />
          </motion.div>
          <motion.h1
            className="font-heading text-4xl font-bold leading-[1.1] tracking-tight text-foreground sm:text-5xl"
            {...fadeUp(0.22)}
          >
            {t('common.slogan')}
          </motion.h1>
          <motion.p
            className="mt-4 max-w-md text-base leading-relaxed text-muted-foreground sm:text-lg"
            {...fadeUp(0.32)}
          >
            {t('landing.hero.subtitle')}
          </motion.p>
          <motion.div
            className="neo-raised mt-8 inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-medium text-muted-foreground"
            {...fadeUp(0.4)}
          >
            <span className="size-2 rounded-full bg-success" aria-hidden />
            {t('landing.hero.syncOnline')}
          </motion.div>
        </div>

        <motion.div
          className="neo-raised w-full rounded-lg p-6 sm:p-8"
          initial={reduceMotion ? false : { opacity: 0.01, scale: 0.96, y: 16 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={
            reduceMotion
              ? { duration: 0 }
              : { duration: 0.55, delay: 0.28, ease: [0.22, 1, 0.36, 1] }
          }
        >
          <h2 className="mb-1 font-heading text-xl font-bold text-foreground">
            {t('auth.loginTitle')}
          </h2>
          <p className="mb-6 text-sm text-muted-foreground">{t('auth.loginSubtitle')}</p>
          <LoginForm />
        </motion.div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-background" aria-busy="true" />}>
      <LoginPageInner />
    </Suspense>
  );
}
