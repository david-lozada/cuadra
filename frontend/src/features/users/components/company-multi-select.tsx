'use client';

import { Building2 } from 'lucide-react';
import { Label } from '@/components/ui/label';
import { useI18n } from '@/i18n';

export interface CompanyOption {
  id: string;
  name: string;
}

interface CompanyMultiSelectProps {
  companies: CompanyOption[];
  value: string[];
  onChange: (next: string[]) => void;
  disabled?: boolean;
}

export function CompanyMultiSelect({
  companies,
  value,
  onChange,
  disabled = false,
}: CompanyMultiSelectProps) {
  const { t } = useI18n();

  const toggle = (id: string) => {
    if (disabled) return;
    onChange(
      value.includes(id) ? value.filter((item) => item !== id) : [...value, id],
    );
  };

  return (
    <div>
      <Label className="mb-1.5 text-[11.5px] font-medium text-muted-foreground">
        {t('users.assignedCompanies')}
      </Label>
      {companies.length === 0 ? (
        <p className="text-[12px] text-muted-foreground">{t('users.noCompanies')}</p>
      ) : (
        <div className="flex flex-wrap gap-1.5" role="group" aria-label={t('users.assignedCompanies')}>
          {companies.map((company) => {
            const selected = value.includes(company.id);
            return (
              <button
                key={company.id}
                type="button"
                disabled={disabled}
                aria-pressed={selected}
                onClick={() => toggle(company.id)}
                className={`inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-[12px] ${
                  selected
                    ? 'border-primary/55 bg-primary/10 font-semibold text-primary'
                    : 'border-border bg-background font-medium text-muted-foreground'
                }`}
              >
                <Building2 className="h-3 w-3" />
                {company.name}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
