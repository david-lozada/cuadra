'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/providers/auth-provider';
import { useUiStore } from '@/stores/ui-store';
import { isPlatformUser, postLoginPath } from '@/lib/auth/post-login-path';
import { LandingNav } from './landing-nav';
import { LandingParallax } from './landing-parallax';
import { HeroSplit } from './hero-split';
import { HowItWorksSection } from './how-it-works-section';
import { BentoFeaturesSection } from './bento-features-section';
import { DayWithCuadraSection } from './day-with-cuadra-section';
import { TrustSection } from './trust-section';
import { PricingSection } from './pricing-section';
import { FaqSection } from './faq-section';
import { FinalCtaSection } from './final-cta-section';
import { LandingFooter } from './landing-footer';

export default function LandingPage() {
  const { isAuthenticated, isLoading, user, organizations } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (isLoading || !isAuthenticated) return;
    if (isPlatformUser(user)) {
      router.replace(postLoginPath(user, organizations));
      return;
    }
    const savedOrgId = localStorage.getItem('currentOrgId');
    const lastPath = useUiStore.getState().lastVisitedPath;
    useUiStore.getState().clearLastVisitedPath();
    const target = savedOrgId && lastPath ? lastPath : savedOrgId ? '/dashboard' : postLoginPath(user, organizations);
    router.replace(target);
  }, [isLoading, isAuthenticated, router, user, organizations]);

  if (isLoading || isAuthenticated) {
    return <div className="min-h-screen" aria-busy="true" />;
  }

  return (
    <div className="relative overflow-x-hidden">
      <LandingParallax />
      <div className="relative z-10">
        <LandingNav />
        <main>
          <HeroSplit />
          <HowItWorksSection />
          <BentoFeaturesSection />
          <DayWithCuadraSection />
          <TrustSection />
          <PricingSection />
          <FaqSection />
          <FinalCtaSection />
        </main>
        <LandingFooter />
      </div>
    </div>
  );
}
