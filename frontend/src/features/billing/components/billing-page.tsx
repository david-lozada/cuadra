'use client';

import { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Banknote, DollarSign } from 'lucide-react';
import { useAuth } from '@/providers/auth-provider';
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { useI18n } from '@/i18n';
import { parsePlanFeatures } from '@/lib/parse-features';
import { cn } from '@/lib/utils';
import { RoleGuard } from '@/components/ui/role-guard';
import { ROLE_LEVEL } from '@/lib/auth/roles';
import { useBilling } from '../hooks/use-billing';
import { BillingPagoMovil } from './billing-pago-movil';
import { BillingCash } from './billing-cash';
import { BillingPaymentHistory } from './billing-payment-history';
import type { Plan } from '../models/billing.model';
import type { SubscriptionPayment } from '../models/subscription-payment.model';
import { planAmountUsd, type BillingInterval } from '../lib/plan-price';
import { subscriptionPaymentService } from '../services/subscription-payment.service';
import { userFacingApiError } from '@/lib/api/user-facing-api-error';

const FEATURE_TO_KEY: Record<string, string> = {
  suppliers: 'billing.feature.suppliers',
  customers: 'billing.feature.customers',
  products: 'billing.feature.products',
  export: 'billing.feature.export',
  purchase_orders: 'billing.feature.purchase_orders',
  sales: 'billing.feature.sales',
  inventory: 'billing.feature.inventory',
  api_access: 'billing.feature.api_access',
  audit_log: 'billing.feature.audit_log',
  multiple_orgs: 'billing.feature.multiple_orgs',
  white_label: 'billing.feature.white_label',
  priority_support: 'billing.feature.priority_support',
};

const BASE_FEATURES = new Set(['basic_auth', 'multi_currency', 'basic_reports', 'advanced_reports']);

function BillingAccessDenied() {
  const { t } = useI18n();
  return (
    <Alert>
      <AlertDescription className="space-y-1 leading-relaxed max-w-prose">
        <p className="font-medium text-foreground">{t('billing.accessDenied.title')}</p>
        <p>{t('billing.accessDenied.description')}</p>
      </AlertDescription>
    </Alert>
  );
}

export default function BillingPage() {
  return (
    <RoleGuard minLevel={ROLE_LEVEL.executive} fallback={<BillingAccessDenied />}>
      <BillingWorkspace />
    </RoleGuard>
  );
}

function BillingWorkspace() {
  const { t, tp } = useI18n();
  const { currentOrg } = useAuth();
  const { plans, loading, error } = useBilling();

  const currentPlanName = currentOrg?.plan?.name;
  const currentInterval = currentOrg?.billingInterval === 'annual' ? 'annual' : 'monthly';
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);

  const [selectedPlan, setSelectedPlan] = useState<Plan | null>(null);
  const [pagoMovilOpen, setPagoMovilOpen] = useState(false);
  const [cashOpen, setCashOpen] = useState(false);
  const [interval, setInterval] = useState<BillingInterval>('monthly');
  const [payments, setPayments] = useState<SubscriptionPayment[]>([]);
  const [paymentsLoading, setPaymentsLoading] = useState(true);

  const loadPayments = useCallback(async () => {
    setPaymentsLoading(true);
    try {
      const data = await subscriptionPaymentService.findAll();
      setPayments(data);
    } catch (err) {
      userFacingApiError(err, t('subscription.payment.error.loadHistory'));
    } finally {
      setPaymentsLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void loadPayments();
  }, [loadPayments]);

  const hasPendingPayment = payments.some((payment) => payment.status === 'pending');

  const handlePagoMovil = (plan: Plan) => {
    if (hasPendingPayment) return;
    setSelectedPlan(plan);
    setPagoMovilOpen(true);
  };

  const handleCash = (plan: Plan) => {
    if (hasPendingPayment) return;
    setSelectedPlan(plan);
    setCashOpen(true);
  };

  const handleSubmitted = () => {
    void loadPayments();
  };

  if (loading) {
    return (
      <div className="h-full flex flex-col gap-6">
        <div className="flex-1 overflow-y-auto">
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <Card key={i} className="flex flex-col animate-pulse">
                <CardHeader className="p-4 pb-0">
                  <div className="h-5 w-20 bg-muted rounded" />
                  <div className="h-7 w-28 bg-muted rounded mt-1" />
                </CardHeader>
                <CardContent className="flex-1 p-4 pt-2">
                  <div className="space-y-1.5">
                    <div className="h-3 w-full bg-muted rounded" />
                    <div className="h-3 w-3/4 bg-muted rounded" />
                    <div className="h-3 w-1/2 bg-muted rounded" />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col gap-6">
      {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}

      {currentOrg && currentOrg.subscriptionStatus === 'trialing' && currentOrg.subscriptionExpiresAt && (
        <Alert>
          <AlertDescription className="leading-relaxed max-w-prose">
            {tp('subscription.status.trialing', {
              plan: currentOrg.plan?.label ?? '',
              date: new Date(currentOrg.subscriptionExpiresAt).toLocaleDateString('es-VE'),
            })}
          </AlertDescription>
        </Alert>
      )}
      {currentOrg && currentOrg.subscriptionStatus !== 'inactive' && currentOrg.subscriptionStatus !== 'trialing' && (
        <Alert>
          <AlertDescription className="leading-relaxed max-w-prose">
            {currentOrg.subscriptionStatus === 'active' && currentOrg.subscriptionExpiresAt
              ? tp('subscription.status.active', {
                  plan: currentOrg.plan?.label ?? '',
                  date: new Date(currentOrg.subscriptionExpiresAt).toLocaleDateString('es-VE'),
                })
              : currentOrg.subscriptionStatus === 'past_due' && currentOrg.subscriptionExpiresAt
                ? tp('subscription.status.pastDue', {
                    date: new Date(currentOrg.subscriptionExpiresAt).toLocaleDateString('es-VE'),
                  })
                : null}
          </AlertDescription>
        </Alert>
      )}
      {currentOrg && currentOrg.subscriptionStatus === 'inactive' && (
        <Alert>
          <AlertDescription className="leading-relaxed max-w-prose">
            {t('subscription.status.inactive')}
          </AlertDescription>
        </Alert>
      )}

      {hasPendingPayment && (
        <Alert>
          <AlertDescription>{t('subscription.payment.pendingBlocked')}</AlertDescription>
        </Alert>
      )}

      {!loading && plans.length === 0 && !error && (
        <Alert>
          <AlertDescription>{t('billing.error.load')}</AlertDescription>
        </Alert>
      )}

      {!loading && plans.length > 0 && (
        <div className="flex-1 overflow-y-auto space-y-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">{t('billing.trialNote')}</p>
            <div className="inline-flex rounded-lg border p-1" role="group" aria-label={t('billing.intervalAria')}>
              <Button
                type="button"
                size="sm"
                variant={interval === 'monthly' ? 'default' : 'ghost'}
                onClick={() => setInterval('monthly')}
              >
                {t('billing.monthly')}
              </Button>
              <Button
                type="button"
                size="sm"
                variant={interval === 'annual' ? 'default' : 'ghost'}
                onClick={() => setInterval('annual')}
              >
                {t('billing.annual')}
              </Button>
            </div>
          </div>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {plans
              .filter((p) => p.isActive)
              .map((plan) => {
                const isCurrent = currentPlanName === plan.name;
                const features = parsePlanFeatures(plan.features)
                    .filter((f) => !BASE_FEATURES.has(f) && FEATURE_TO_KEY[f])
                    .map((f) => t(FEATURE_TO_KEY[f]));
                const price = planAmountUsd(plan, interval);
                const isActiveCurrent = isCurrent && currentOrg?.subscriptionStatus === 'active';
                const sameInterval = currentInterval === interval;
                const actionHint = isActiveCurrent
                  ? sameInterval
                    ? t('billing.renew')
                    : t('billing.switchInterval')
                  : null;

                return (
                  <Card key={plan.id} className={cn('flex flex-col', isCurrent ? 'ring-2 ring-primary' : '')}>
                    <CardHeader className="p-3 pb-0">
                      <div className="flex items-center justify-between">
                        <CardTitle className="text-base">{plan.label}</CardTitle>
                        {isCurrent && <Badge className="text-[10px] h-5">{t('billing.currentPlan')}</Badge>}
                      </div>
                      <CardDescription className="text-lg font-bold text-foreground mt-0.5 tabular-nums">
                        ${price}
                        <span className="text-[11px] font-normal text-muted-foreground">
                          {interval === 'annual' ? t('billing.perYear') : t('billing.perMonth')}
                        </span>
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="flex-1 flex flex-col gap-1.5 p-3 pt-1.5">
                      {features.length > 0 && (
                        <ul className="space-y-0">
                          {features.map((label: string, i: number) => (
                            <li key={i} className="text-[11px] text-muted-foreground">
                              {label}
                            </li>
                          ))}
                        </ul>
                      )}
                      <div className="mt-auto space-y-1">
                        {actionHint && (
                          <p className="text-[11px] text-muted-foreground">{actionHint}</p>
                        )}
                        <Button
                          className="w-full"
                          size="sm"
                          onClick={() => handlePagoMovil(plan)}
                          disabled={hasPendingPayment}
                        >
                          <Banknote className="mr-1.5 h-3.5 w-3.5" />
                          {t('subscription.payment.pagoMovil')}
                        </Button>
                        <Button
                          className="w-full"
                          variant="outline"
                          size="sm"
                          onClick={() => handleCash(plan)}
                          disabled={hasPendingPayment}
                        >
                          <DollarSign className="mr-1.5 h-3.5 w-3.5" />
                          {t('subscription.payment.cashUsd')}
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
          </div>
        </div>
      )}

      <BillingPaymentHistory payments={payments} loading={paymentsLoading} />

      {mounted && pagoMovilOpen && selectedPlan && createPortal(
        <BillingPagoMovil
          plan={selectedPlan}
          open={pagoMovilOpen}
          onOpenChange={setPagoMovilOpen}
          interval={interval}
          onSubmitted={handleSubmitted}
        />,
        document.body,
      )}
      {mounted && cashOpen && selectedPlan && createPortal(
        <BillingCash
          plan={selectedPlan}
          open={cashOpen}
          onOpenChange={setCashOpen}
          interval={interval}
          onSubmitted={handleSubmitted}
        />,
        document.body,
      )}
    </div>
  );
}
