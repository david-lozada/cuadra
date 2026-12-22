import type { Metadata } from 'next';
import { MarketingShell } from '@/features/landing/components/marketing-shell';

export const metadata: Metadata = {
  title: 'Cuadra — Caja, inventario y cuentas en orden',
  description:
    'Vende en dólares y bolívares con la tasa BCV del día, controla tu stock y cierra la caja sin sorpresas.',
};

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return <MarketingShell>{children}</MarketingShell>;
}
