'use client';

import Link from 'next/link';
import { useI18n } from '@/i18n';
import { CuadraLogo } from '@/components/brand/cuadra-logo';

export function LandingFooter() {
  const { t } = useI18n();
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-white/[0.08] px-4 py-10 sm:px-6 lg:px-10">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 sm:flex-row">
        <CuadraLogo variant="full" size={22} theme="dark" />
        <nav className="flex flex-wrap items-center justify-center gap-4 text-sm text-[#9CA3AF]">
          <a href="#producto" className="transition-colors hover:text-[#F5F7FA]">
            {t('landing.nav.product')}
          </a>
          <a href="#como-funciona" className="transition-colors hover:text-[#F5F7FA]">
            {t('landing.nav.how')}
          </a>
          <a href="#precios" className="transition-colors hover:text-[#F5F7FA]">
            {t('landing.nav.pricing')}
          </a>
          <a href="#faq" className="transition-colors hover:text-[#F5F7FA]">
            {t('landing.nav.faq')}
          </a>
          <Link href="/login" className="transition-colors hover:text-[#F5F7FA]">
            {t('landing.nav.login')}
          </Link>
        </nav>
        <p className="text-xs text-[#9CA3AF]">
          © {year} Cuadra. {t('landing.footer.rights')}
        </p>
      </div>
    </footer>
  );
}
