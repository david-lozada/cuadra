'use client';

import { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { useI18n } from '@/i18n';
import { LandingCard } from './landing-card';
import { LandingSectionHeader } from './landing-section-header';
import { CurrencyToggle } from './currency-toggle';
import { CashClosePreview } from './cash-close-preview';
import { DEMO_BCV_RATE, formatDemoMoney, type DemoCurrency } from '../lib/landing-demo';
import { LANDING_SPRING, LANDING_STAGGER, landingReveal } from '../lib/landing-motion';

function InventoryGraphic({
  alert,
  labels,
}: {
  alert: string;
  labels: [string, string, string];
}) {
  const rows = [
    { name: labels[0], width: '82%', tone: 'bg-[#14B8A6]' },
    { name: labels[1], width: '46%', tone: 'bg-[#14B8A6]' },
    { name: labels[2], width: '18%', tone: 'bg-[#F2B33D]' },
  ];

  return (
    <div className="mt-4 space-y-3">
      {rows.map((row) => (
        <div key={row.name}>
          <div className="mb-1 flex justify-between text-xs text-[#9CA3AF]">
            <span>{row.name}</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-white/[0.08]">
            <div className={`h-full rounded-full ${row.tone}`} style={{ width: row.width }} />
          </div>
        </div>
      ))}
      <span className="inline-flex rounded-full border border-[#F2B33D]/40 bg-[#F2B33D]/10 px-2.5 py-1 text-xs font-semibold text-[#F2B33D]">
        {alert}
      </span>
    </div>
  );
}

const REPORT_BARS = [42, 68, 54, 80, 63, 90] as const;

function ReportsGraphic({ profitLabel, salesLabel }: { profitLabel: string; salesLabel: string }) {
  const bars = REPORT_BARS;
  return (
    <div className="mt-4">
      <div className="flex h-24 items-end gap-2" aria-hidden>
        {bars.map((height) => (
          <div
            key={height}
            className="flex-1 rounded-t-md bg-[#14B8A6]/80"
            style={{ height: `${height}%` }}
          />
        ))}
      </div>
      <div className="mt-3 flex justify-between text-sm">
        <span className="text-[#9CA3AF]">{salesLabel}</span>
        <span className="font-mono font-medium tabular-nums text-[#F5F7FA]" data-numeric>
          {formatDemoMoney(186.4, 'USD')}
        </span>
      </div>
      <div className="mt-1 flex justify-between text-sm">
        <span className="text-[#9CA3AF]">{profitLabel}</span>
        <span className="font-mono font-medium tabular-nums text-[#5EEAD4]" data-numeric>
          {formatDemoMoney(54.2, 'USD')}
        </span>
      </div>
    </div>
  );
}

export function BentoFeaturesSection() {
  const { t } = useI18n();
  const reduceMotion = useReducedMotion();
  const [currency, setCurrency] = useState<DemoCurrency>('USD');
  const sampleUsd = 4.5;
  const sample = currency === 'USD' ? sampleUsd : sampleUsd * DEMO_BCV_RATE;

  return (
    <section id="producto" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-10">
      <LandingSectionHeader
        eyebrow={t('landing.bento.eyebrow')}
        title={t('landing.bento.title')}
        subtitle={t('landing.bento.subtitle')}
      />

      <div className="grid gap-4 md:grid-cols-6">
        <motion.div className="md:col-span-3" {...landingReveal(reduceMotion, 0)}>
          <motion.div whileHover={reduceMotion ? undefined : { y: -4 }} transition={LANDING_SPRING}>
            <LandingCard className="h-full p-5">
              <h3 className="font-heading text-lg font-semibold text-[#F5F7FA]">
                {t('landing.bento.currency.title')}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#9CA3AF]">
                {t('landing.bento.currency.desc')}
              </p>
              <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#1D2128] p-3">
                <div>
                  <p className="text-xs text-[#9CA3AF]">{t('landing.pos.productCafe')}</p>
                  <p className="font-heading text-xl font-semibold tabular-nums text-[#5EEAD4]" data-numeric>
                    {formatDemoMoney(sample, currency)}
                  </p>
                </div>
                <CurrencyToggle value={currency} onChange={setCurrency} />
              </div>
            </LandingCard>
          </motion.div>
        </motion.div>

        <motion.div className="md:col-span-3" {...landingReveal(reduceMotion, LANDING_STAGGER)}>
          <motion.div whileHover={reduceMotion ? undefined : { y: -4 }} transition={LANDING_SPRING}>
            <LandingCard className="h-full p-5">
              <h3 className="font-heading text-lg font-semibold text-[#F5F7FA]">{t('landing.bento.pos.title')}</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#9CA3AF]">{t('landing.bento.pos.desc')}</p>
              <div className="mt-4 rounded-xl border border-white/[0.08] bg-[#111315] p-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-[#F5F7FA]">{t('landing.pos.productHarina')}</span>
                  <span className="rounded-full bg-[#5EEAD4] px-2 py-0.5 text-xs font-semibold text-[#06201B]">
                    $ · Bs
                  </span>
                </div>
                <div className="mt-3 flex items-center justify-between text-sm text-[#5EEAD4]">
                  <span>{t('landing.bento.cash.pagoMovil')}</span>
                  <span className="font-mono tabular-nums" data-numeric>
                    {formatDemoMoney(1.2, 'USD')}
                  </span>
                </div>
              </div>
            </LandingCard>
          </motion.div>
        </motion.div>

        <motion.div className="md:col-span-2" {...landingReveal(reduceMotion, LANDING_STAGGER * 2)}>
          <motion.div whileHover={reduceMotion ? undefined : { y: -4 }} transition={LANDING_SPRING}>
            <LandingCard className="h-full p-5">
              <h3 className="font-heading text-lg font-semibold text-[#F5F7FA]">
                {t('landing.bento.inventory.title')}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#9CA3AF]">
                {t('landing.bento.inventory.desc')}
              </p>
              <InventoryGraphic
                alert={t('landing.bento.inventory.alert')}
                labels={[
                  t('landing.pos.productHarina'),
                  t('landing.pos.productCafe'),
                  t('landing.pos.productAceite'),
                ]}
              />
            </LandingCard>
          </motion.div>
        </motion.div>

        <motion.div className="md:col-span-2" {...landingReveal(reduceMotion, LANDING_STAGGER * 3)}>
          <motion.div whileHover={reduceMotion ? undefined : { y: -4 }} transition={LANDING_SPRING}>
            <LandingCard className="h-full p-5">
              <h3 className="font-heading text-lg font-semibold text-[#F5F7FA]">{t('landing.bento.cash.title')}</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#9CA3AF]">{t('landing.bento.cash.desc')}</p>
              <div className="mt-4">
                <CashClosePreview />
              </div>
            </LandingCard>
          </motion.div>
        </motion.div>

        <motion.div className="md:col-span-2" {...landingReveal(reduceMotion, LANDING_STAGGER * 4)}>
          <motion.div whileHover={reduceMotion ? undefined : { y: -4 }} transition={LANDING_SPRING}>
            <LandingCard className="h-full p-5">
              <h3 className="font-heading text-lg font-semibold text-[#F5F7FA]">
                {t('landing.bento.reports.title')}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#9CA3AF]">{t('landing.bento.reports.desc')}</p>
              <ReportsGraphic
                profitLabel={t('landing.bento.reports.profit')}
                salesLabel={t('landing.bento.reports.sales')}
              />
            </LandingCard>
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}
