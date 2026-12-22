'use client';

import { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { useI18n } from '@/i18n';
import { LandingCard } from './landing-card';
import { CurrencyToggle } from './currency-toggle';
import { CashClosePreview } from './cash-close-preview';
import { DEMO_BCV_RATE, formatDemoMoney, type DemoCurrency } from '../lib/landing-demo';
import { LANDING_SPRING, landingReveal } from '../lib/landing-motion';

function InventoryGraphic({
  alert,
  labels,
}: {
  alert: string;
  labels: [string, string, string];
}) {
  const rows = [
    { name: labels[0], width: '82%', tone: 'bg-[#0F766E]' },
    { name: labels[1], width: '46%', tone: 'bg-[#0F766E]' },
    { name: labels[2], width: '18%', tone: 'bg-[#F2B33D]' },
  ];

  return (
    <div className="mt-4 space-y-3">
      {rows.map((row) => (
        <div key={row.name}>
          <div className="mb-1 flex justify-between text-xs text-[#5B6764]">
            <span>{row.name}</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-[#E7E0D4]">
            <div className={`h-full rounded-full ${row.tone}`} style={{ width: row.width }} />
          </div>
        </div>
      ))}
      <span className="inline-flex rounded-full bg-[#F2B33D]/20 px-2.5 py-1 text-xs font-semibold text-[#92400E]">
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
            className="flex-1 rounded-t-md bg-[#0F766E]/80"
            style={{ height: `${height}%` }}
          />
        ))}
      </div>
      <div className="mt-3 flex justify-between text-sm">
        <span className="text-[#5B6764]">{salesLabel}</span>
        <span className="font-semibold tabular-nums text-[#14201E]">{formatDemoMoney(186.4, 'USD')}</span>
      </div>
      <div className="mt-1 flex justify-between text-sm">
        <span className="text-[#5B6764]">{profitLabel}</span>
        <span className="font-semibold tabular-nums text-[#15803D]">{formatDemoMoney(54.2, 'USD')}</span>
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
      <motion.div className="mb-10 max-w-xl" {...landingReveal(reduceMotion)}>
        <h2 className="font-heading text-3xl font-extrabold tracking-tight text-[#14201E]">
          {t('landing.bento.title')}
        </h2>
        <p className="mt-3 text-[#5B6764]">{t('landing.bento.subtitle')}</p>
      </motion.div>

      <div className="grid gap-4 md:grid-cols-6">
        <motion.div className="md:col-span-3" {...landingReveal(reduceMotion, 0)}>
          <motion.div whileHover={reduceMotion ? undefined : { y: -4 }} transition={LANDING_SPRING}>
            <LandingCard className="h-full p-5">
              <h3 className="font-heading text-lg font-bold text-[#14201E]">
                {t('landing.bento.currency.title')}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#5B6764]">
                {t('landing.bento.currency.desc')}
              </p>
              <div className="mt-4 flex items-center justify-between gap-3 rounded-xl bg-[#FBF8F2] p-3">
                <div>
                  <p className="text-xs text-[#5B6764]">{t('landing.pos.productCafe')}</p>
                  <p className="font-heading text-xl font-extrabold tabular-nums text-[#0F766E]">
                    {formatDemoMoney(sample, currency)}
                  </p>
                </div>
                <CurrencyToggle value={currency} onChange={setCurrency} />
              </div>
            </LandingCard>
          </motion.div>
        </motion.div>

        <motion.div className="md:col-span-3" {...landingReveal(reduceMotion, 0.1)}>
          <motion.div whileHover={reduceMotion ? undefined : { y: -4 }} transition={LANDING_SPRING}>
            <LandingCard className="h-full p-5">
              <h3 className="font-heading text-lg font-bold text-[#14201E]">{t('landing.bento.pos.title')}</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#5B6764]">{t('landing.bento.pos.desc')}</p>
              <div className="mt-4 rounded-xl border border-[#E7E0D4] bg-[#14201E] p-4 text-white">
                <div className="flex items-center justify-between">
                  <span className="text-sm">{t('landing.pos.productHarina')}</span>
                  <span className="rounded-full bg-[#5EEAD4] px-2 py-0.5 text-xs font-bold text-[#06201B]">
                    $ · Bs
                  </span>
                </div>
                <div className="mt-3 flex items-center justify-between text-sm text-[#5EEAD4]">
                  <span>{t('landing.bento.cash.pagoMovil')}</span>
                  <span className="tabular-nums">{formatDemoMoney(1.2, 'USD')}</span>
                </div>
              </div>
            </LandingCard>
          </motion.div>
        </motion.div>

        <motion.div className="md:col-span-2" {...landingReveal(reduceMotion, 0.12)}>
          <motion.div whileHover={reduceMotion ? undefined : { y: -4 }} transition={LANDING_SPRING}>
            <LandingCard className="h-full p-5">
              <h3 className="font-heading text-lg font-bold text-[#14201E]">
                {t('landing.bento.inventory.title')}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#5B6764]">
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

        <motion.div className="md:col-span-2" {...landingReveal(reduceMotion, 0.18)}>
          <motion.div whileHover={reduceMotion ? undefined : { y: -4 }} transition={LANDING_SPRING}>
            <LandingCard className="h-full p-5">
              <h3 className="font-heading text-lg font-bold text-[#14201E]">{t('landing.bento.cash.title')}</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#5B6764]">{t('landing.bento.cash.desc')}</p>
              <div className="mt-4">
                <CashClosePreview />
              </div>
            </LandingCard>
          </motion.div>
        </motion.div>

        <motion.div className="md:col-span-2" {...landingReveal(reduceMotion, 0.24)}>
          <motion.div whileHover={reduceMotion ? undefined : { y: -4 }} transition={LANDING_SPRING}>
            <LandingCard className="h-full p-5">
              <h3 className="font-heading text-lg font-bold text-[#14201E]">
                {t('landing.bento.reports.title')}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#5B6764]">{t('landing.bento.reports.desc')}</p>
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
