'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useI18n } from '@/i18n';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { sileo } from 'sileo';
import { toastUserFacingApiError } from '@/lib/api/user-facing-api-error';
import { ReportsTemplatesPanel } from './reports-templates-panel';
import { useDeleteReport } from '../hooks/use-reports';

export function ReportsFixedPage() {
  const { t } = useI18n();
  const [selectedTemplateId, setSelectedTemplateId] = useState<string | null>(null);
  const [reportToDelete, setReportToDelete] = useState<string | null>(null);
  const deleteMutation = useDeleteReport();

  const handleDeleteTemplate = async () => {
    if (!reportToDelete) return;
    try {
      await deleteMutation.mutateAsync(reportToDelete);
      sileo.success({ description: t('reports.deleted') });
    } catch (err) {
      toastUserFacingApiError(err, t('reports.error.delete'));
    }
    setReportToDelete(null);
    if (selectedTemplateId === reportToDelete) setSelectedTemplateId(null);
  };

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <CardTitle>{t('reports.fixed.title')}</CardTitle>
          <CardDescription>{t('reports.fixed.description')}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-muted-foreground">{t('reports.dynamic.upgradeHint')}</p>
          <Button asChild variant="outline" size="sm">
            <Link href="/billing">{t('plan.upgradeScreen.cta')}</Link>
          </Button>
        </CardContent>
      </Card>

      {selectedTemplateId ? (
        <div>
          <button
            type="button"
            className="mb-3 text-xs text-primary"
            onClick={() => setSelectedTemplateId(null)}
          >
            {t('reports.backToList')}
          </button>
          <ReportsTemplatesPanel
            selectedReportId={selectedTemplateId}
            onSelectReport={setSelectedTemplateId}
            onDeleteReport={setReportToDelete}
          />
        </div>
      ) : (
        <ReportsTemplatesPanel
          selectedReportId={null}
          onSelectReport={setSelectedTemplateId}
          onDeleteReport={setReportToDelete}
        />
      )}

      <ConfirmDialog
        open={!!reportToDelete}
        title={t('reports.deleteConfirm')}
        message={t('reports.deleteConfirmDesc')}
        onConfirm={handleDeleteTemplate}
        onCancel={() => setReportToDelete(null)}
        loading={deleteMutation.isPending}
      />
    </div>
  );
}
