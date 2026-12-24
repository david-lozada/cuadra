'use client';

import { useMemo, useRef, useState } from 'react';
import { FileSpreadsheet, Upload } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { usePlanLevel } from '@/hooks/use-plan-level';
import { useI18n } from '@/i18n';
import { userFacingApiError } from '@/lib/api/user-facing-api-error';
import { syncEngine } from '@/lib/sync/sync-engine';
import { sileo } from 'sileo';
import { productService } from '@/features/products/services/product.service';
import {
  IMPORT_FIELDS,
  autoMapColumns,
  chunkRows,
  downloadProductImportTemplate,
  mapImportRows,
  parseImportFile,
  toBulkImportPayload,
  validateMappedRows,
  type BulkImportSummary,
  type ColumnMapping,
  type ImportPreviewRow,
  type ParsedSheet,
} from '@/features/products/lib/product-import';

interface ProductImportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onImported: () => Promise<void> | void;
}

type Step = 'upload' | 'map' | 'summary';

const UNMAPPED = '__none__';

export function ProductImportDialog({
  open,
  onOpenChange,
  onImported,
}: ProductImportDialogProps) {
  const { t, tp } = useI18n();
  const canCreateCatalog = usePlanLevel('negocio');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<Step>('upload');
  const [sheet, setSheet] = useState<ParsedSheet | null>(null);
  const [mapping, setMapping] = useState<ColumnMapping | null>(null);
  const [duplicateMode, setDuplicateMode] = useState<'skip' | 'update'>('skip');
  const [createMissingCatalog, setCreateMissingCatalog] = useState(true);
  const [fileError, setFileError] = useState('');
  const [importing, setImporting] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [summary, setSummary] = useState<BulkImportSummary | null>(null);

  const preview = useMemo(() => {
    if (!sheet || !mapping) return [] as ImportPreviewRow[];
    return validateMappedRows(mapImportRows(sheet.rows, mapping));
  }, [sheet, mapping]);

  const validCount = preview.filter((row) => row.status !== 'error').length;
  const errorCount = preview.filter((row) => row.status === 'error').length;

  const reset = () => {
    setStep('upload');
    setSheet(null);
    setMapping(null);
    setDuplicateMode('skip');
    setCreateMissingCatalog(true);
    setFileError('');
    setImporting(false);
    setProgress({ done: 0, total: 0 });
    setSummary(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleOpenChange = (next: boolean) => {
    if (!next) reset();
    onOpenChange(next);
  };

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setFileError('');
    const lower = file.name.toLowerCase();
    if (!lower.endsWith('.csv') && !lower.endsWith('.xlsx')) {
      setFileError(t('products.import.invalidFile'));
      return;
    }
    try {
      const parsed = await parseImportFile(file);
      if (parsed.headers.length === 0 || parsed.rows.length === 0) {
        setFileError(t('products.import.emptyFile'));
        return;
      }
      setSheet(parsed);
      setMapping(autoMapColumns(parsed.headers));
      setStep('map');
    } catch {
      setFileError(t('products.import.parseError'));
    }
  };

  const startImport = async () => {
    const payload = toBulkImportPayload(preview);
    if (payload.length === 0) {
      setFileError(t('products.import.noValidRows'));
      return;
    }
    setImporting(true);
    setFileError('');
    const batches = chunkRows(payload);
    const aggregate: BulkImportSummary = {
      created: 0,
      updated: 0,
      skipped: 0,
      errors: [],
    };
    setProgress({ done: 0, total: payload.length });
    try {
      let processed = 0;
      for (const batch of batches) {
        const result = await productService.bulkImport({
          rows: batch,
          duplicateMode,
          createMissingCatalog: canCreateCatalog && createMissingCatalog,
        });
        aggregate.created += result.created;
        aggregate.updated += result.updated;
        aggregate.skipped += result.skipped;
        aggregate.errors.push(...result.errors);
        processed += batch.length;
        setProgress({ done: processed, total: payload.length });
      }
      setSummary(aggregate);
      setStep('summary');
      await onImported();
      void syncEngine.pull();
      sileo.success({ description: t('products.import.done') });
    } catch (err) {
      setFileError(userFacingApiError(err, t('products.import.error')));
    } finally {
      setImporting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{t('products.import.title')}</DialogTitle>
          <DialogDescription>{t('products.import.subtitle')}</DialogDescription>
        </DialogHeader>

        {fileError && (
          <Alert variant="destructive">
            <AlertDescription>{fileError}</AlertDescription>
          </Alert>
        )}

        {step === 'upload' && (
          <div className="space-y-4">
            <div
              className="flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-border bg-muted/30 px-4 py-10 text-center"
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => {
                event.preventDefault();
                void handleFile(event.dataTransfer.files[0]);
              }}
            >
              <Upload className="h-8 w-8 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">{t('products.import.dropHint')}</p>
              <input
                ref={fileInputRef}
                data-testid="import-file-input"
                type="file"
                accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                className="sr-only"
                aria-label={t('products.import.chooseFile')}
                onChange={(event) => void handleFile(event.target.files?.[0])}
              />
              <Button type="button" variant="outline" onClick={() => fileInputRef.current?.click()}>
                {t('products.import.chooseFile')}
              </Button>
            </div>
            <Button type="button" variant="ghost" onClick={() => downloadProductImportTemplate()}>
              <FileSpreadsheet className="h-3.5 w-3.5" />
              {t('products.import.downloadTemplate')}
            </Button>
          </div>
        )}

        {step === 'map' && sheet && mapping && (
          <div className="space-y-4">
            <p className="text-sm font-medium">{t('products.import.mappingTitle')}</p>
            <div className="grid gap-3 sm:grid-cols-2">
              {IMPORT_FIELDS.map((field) => (
                <div key={field} className="space-y-1">
                  <Label>{t(`products.import.field.${field}`)}</Label>
                  <Select
                    value={mapping[field] || UNMAPPED}
                    onValueChange={(value) =>
                      setMapping({
                        ...mapping,
                        [field]: value === UNMAPPED ? '' : value,
                      })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={UNMAPPED}>{t('products.import.unmapped')}</SelectItem>
                      {sheet.headers.map((header) => (
                        <SelectItem key={header} value={header}>
                          {header}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ))}
            </div>

            <div className="flex flex-col gap-3 rounded-lg border border-border p-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <Label>{t('products.import.duplicates')}</Label>
                <Select
                  value={duplicateMode}
                  onValueChange={(value) => setDuplicateMode(value as 'skip' | 'update')}
                >
                  <SelectTrigger className="min-w-[220px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="skip">{t('products.import.skipExisting')}</SelectItem>
                    <SelectItem value="update">{t('products.import.updateExisting')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {canCreateCatalog && (
                <label className="flex items-center gap-2 text-sm">
                  <Switch
                    checked={createMissingCatalog}
                    onCheckedChange={setCreateMissingCatalog}
                  />
                  {t('products.import.createMissing')}
                </label>
              )}
            </div>

            <p className="text-sm text-muted-foreground">
              {tp('products.import.previewCount', {
                valid: String(validCount),
                errors: String(errorCount),
              })}
            </p>
            <div className="max-h-56 overflow-auto rounded-lg border border-border">
              <table className="w-full text-left text-sm">
                <thead className="bg-muted/40 text-xs text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2">{t('products.import.row')}</th>
                    <th className="px-3 py-2">{t('products.field.code')}</th>
                    <th className="px-3 py-2">{t('products.field.name')}</th>
                    <th className="px-3 py-2">{t('products.field.pvpUsd')}</th>
                    <th className="px-3 py-2">{t('products.import.status')}</th>
                  </tr>
                </thead>
                <tbody>
                  {preview.slice(0, 50).map((row) => (
                    <tr key={row.row} className="border-t border-border">
                      <td className="px-3 py-2 tabular-nums">{row.row}</td>
                      <td className="px-3 py-2">{row.payload.code || '—'}</td>
                      <td className="px-3 py-2">{row.payload.name || '—'}</td>
                      <td className="px-3 py-2 tabular-nums">
                        {row.payload.dollarPrice ?? '—'}
                      </td>
                      <td className="px-3 py-2">
                        {row.status === 'error'
                          ? t('products.import.rowError')
                          : row.status === 'warning'
                            ? t('products.import.rowWarning')
                            : t('products.import.rowValid')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {importing && (
              <p className="text-sm text-muted-foreground">
                {tp('products.import.progress', {
                  done: String(progress.done),
                  total: String(progress.total),
                })}
              </p>
            )}
          </div>
        )}

        {step === 'summary' && summary && (
          <div className="space-y-3">
            <p className="text-sm font-medium">{t('products.import.summaryTitle')}</p>
            <ul className="space-y-1 text-sm">
              <li>{tp('products.import.created', { count: String(summary.created) })}</li>
              <li>{tp('products.import.updated', { count: String(summary.updated) })}</li>
              <li>{tp('products.import.skipped', { count: String(summary.skipped) })}</li>
            </ul>
            {summary.errors.length > 0 && (
              <div className="max-h-40 overflow-auto rounded-lg border border-border p-3 text-sm">
                {summary.errors.map((error) => (
                  <p key={`${error.row}-${error.code ?? ''}-${error.message}`}>
                    {tp('products.import.rowIssue', {
                      row: String(error.row),
                      message: translateImportError(error.message, t),
                    })}
                  </p>
                ))}
              </div>
            )}
          </div>
        )}

        <DialogFooter>
          {step === 'map' && (
            <Button type="button" variant="outline" onClick={() => setStep('upload')} disabled={importing}>
              {t('common.back')}
            </Button>
          )}
          {step === 'map' && (
            <Button
              type="button"
              onClick={() => void startImport()}
              disabled={importing || validCount === 0}
            >
              {importing ? t('products.import.importing') : t('products.import.start')}
            </Button>
          )}
          {step === 'summary' && (
            <Button type="button" onClick={() => handleOpenChange(false)}>
              {t('common.close')}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function translateImportError(
  message: string,
  t: (key: string) => string,
): string {
  const key = `apiError.${message}`;
  const translated = t(key);
  if (translated !== key) return translated;
  const nested = t(`apiError.PRODUCT.${message.replace('PRODUCT.', '')}`);
  if (nested !== `apiError.PRODUCT.${message.replace('PRODUCT.', '')}`) {
    return nested;
  }
  return message;
}
