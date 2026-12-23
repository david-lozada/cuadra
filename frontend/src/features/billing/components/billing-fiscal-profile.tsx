'use client';

import { useCallback, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useI18n } from '@/i18n';
import { sileo } from 'sileo';
import { userFacingApiError } from '@/lib/api/user-facing-api-error';
import { subscriptionPaymentService } from '../services/subscription-payment.service';
import type { FiscalProfile } from '../models/subscription-payment.model';

const emptyProfile: FiscalProfile = {
  id: '',
  name: '',
  fiscalName: '',
  taxId: '',
  fiscalAddress: '',
  billingEmail: '',
};

export function BillingFiscalProfile() {
  const { t } = useI18n();
  const [profile, setProfile] = useState<FiscalProfile>(emptyProfile);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await subscriptionPaymentService.getFiscalProfile();
      setProfile({
        ...data,
        fiscalName: data.fiscalName ?? '',
        taxId: data.taxId ?? '',
        fiscalAddress: data.fiscalAddress ?? '',
        billingEmail: data.billingEmail ?? '',
      });
    } catch (err) {
      userFacingApiError(err, t('billing.fiscal.error.load'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const saved = await subscriptionPaymentService.updateFiscalProfile({
        fiscalName: profile.fiscalName,
        taxId: profile.taxId,
        fiscalAddress: profile.fiscalAddress,
        billingEmail: profile.billingEmail,
      });
      setProfile({
        ...saved,
        fiscalName: saved.fiscalName ?? '',
        taxId: saved.taxId ?? '',
        fiscalAddress: saved.fiscalAddress ?? '',
        billingEmail: saved.billingEmail ?? '',
      });
      sileo.success({ description: t('billing.fiscal.saved') });
    } catch (err) {
      userFacingApiError(err, t('billing.fiscal.error.save'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader className="p-4 pb-2">
        <CardTitle className="text-base">{t('billing.fiscal.title')}</CardTitle>
        <CardDescription>{t('billing.fiscal.description')}</CardDescription>
      </CardHeader>
      <CardContent className="p-4 pt-0 space-y-3">
        {loading ? (
          <p className="text-sm text-muted-foreground">{t('common.loading')}</p>
        ) : (
          <>
            <div className="grid gap-3 md:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="fiscal-name">{t('billing.fiscal.fiscalName')}</Label>
                <Input
                  id="fiscal-name"
                  value={profile.fiscalName ?? ''}
                  onChange={(e) => setProfile((prev) => ({ ...prev, fiscalName: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="fiscal-tax-id">{t('billing.fiscal.taxId')}</Label>
                <Input
                  id="fiscal-tax-id"
                  value={profile.taxId ?? ''}
                  onChange={(e) => setProfile((prev) => ({ ...prev, taxId: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5 md:col-span-2">
                <Label htmlFor="fiscal-address">{t('billing.fiscal.fiscalAddress')}</Label>
                <Input
                  id="fiscal-address"
                  value={profile.fiscalAddress ?? ''}
                  onChange={(e) => setProfile((prev) => ({ ...prev, fiscalAddress: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5 md:col-span-2">
                <Label htmlFor="fiscal-email">{t('billing.fiscal.billingEmail')}</Label>
                <Input
                  id="fiscal-email"
                  type="email"
                  value={profile.billingEmail ?? ''}
                  onChange={(e) => setProfile((prev) => ({ ...prev, billingEmail: e.target.value }))}
                />
              </div>
            </div>
            <Button type="button" size="sm" onClick={() => void handleSave()} disabled={saving}>
              {saving ? t('common.processing') : t('billing.fiscal.save')}
            </Button>
          </>
        )}
      </CardContent>
    </Card>
  );
}
