'use client';

import { useI18n } from '@/i18n';
import { Palette } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { SupportAccessCard } from '@/features/support-access/components/support-access-card';

export default function SettingsPage() {
  const { t } = useI18n();

  return (
    <div className="space-y-6">
      <Card className="neo-raised border-0 shadow-none">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-foreground">
            <Palette className="h-5 w-5 text-primary" />
            {t('settings.personalization')}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div>
            <p className="text-sm font-medium text-foreground">{t('settings.theme')}</p>
            <p className="text-sm text-muted-foreground">{t('settings.themeSoftTech')}</p>
          </div>
        </CardContent>
      </Card>

      <SupportAccessCard />

      <Card className="neo-raised border-0 shadow-none">
        <CardContent>
          <p className="text-sm text-muted-foreground">{t('settings.description')}</p>
        </CardContent>
      </Card>
    </div>
  );
}
