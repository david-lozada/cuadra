import type { Metadata } from 'next';
import { IBM_Plex_Sans, JetBrains_Mono, Space_Grotesk } from 'next/font/google';
import { MarketingShell } from '@/features/landing/components/marketing-shell';

const landingDisplay = Space_Grotesk({
  subsets: ['latin', 'latin-ext'],
  weight: ['500', '600', '700'],
  variable: '--font-landing-display',
  display: 'swap',
});

const landingSans = IBM_Plex_Sans({
  subsets: ['latin', 'latin-ext'],
  weight: ['400', '500', '600'],
  variable: '--font-landing-sans',
  display: 'swap',
});

const landingMono = JetBrains_Mono({
  subsets: ['latin', 'latin-ext'],
  weight: ['400', '500', '600'],
  variable: '--font-landing-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Cuadra — Caja, inventario y cuentas en orden',
  description:
    'Vende en dólares y bolívares con la tasa BCV del día, controla tu stock y cierra la caja sin sorpresas.',
};

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <MarketingShell
      className={`${landingDisplay.variable} ${landingSans.variable} ${landingMono.variable}`}
    >
      {children}
    </MarketingShell>
  );
}
