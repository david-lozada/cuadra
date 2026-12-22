'use client';

import { useEffect, useState } from 'react';
import { useI18n } from '@/i18n';
import { usePosNavLock } from '@/lib/sync/hooks/use-pos-nav-lock';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from '@/components/ui/select';
import apiClient from '@/lib/api/api-client';
import { useAuth } from '@/providers/auth-provider';

interface AccessibleCompany {
  id: string;
  name: string;
  taxId: string;
  isDefault: boolean;
}

const COMPANY_ID_KEY = 'currentCompanyId';

export function CompanySwitcher() {
  const { currentOrg } = useAuth();
  const { t } = useI18n();
  const { lockNav } = usePosNavLock();
  const [companies, setCompanies] = useState<AccessibleCompany[]>([]);
  const [currentId, setCurrentId] = useState<string>('');

  useEffect(() => {
    if (!currentOrg) {
      setCompanies([]);
      setCurrentId('');
      return;
    }
    let cancelled = false;
    void apiClient
      .get('/companies/my')
      .then((response) => {
        if (cancelled) return;
        const rows = (response.data.data ?? []) as AccessibleCompany[];
        setCompanies(rows);
        const stored = localStorage.getItem(COMPANY_ID_KEY);
        const next =
          rows.find((row) => row.id === stored)?.id ??
          rows.find((row) => row.isDefault)?.id ??
          rows[0]?.id ??
          '';
        setCurrentId(next);
        if (next) localStorage.setItem(COMPANY_ID_KEY, next);
        else localStorage.removeItem(COMPANY_ID_KEY);
      })
      .catch(() => {
        if (!cancelled) {
          setCompanies([]);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [currentOrg]);

  if (!currentOrg || companies.length === 0) return null;

  const current = companies.find((row) => row.id === currentId) ?? companies[0];

  if (companies.length === 1) {
    return (
      <div
        className="mt-1.5 flex h-auto w-full items-center rounded-[9px] border border-border bg-[#161b21] px-2 py-2 text-left"
        title={t('nav.company')}
      >
        <div className="min-w-0">
          <div className="truncate text-[12.5px] font-semibold leading-[1.15]">
            {current.name}
          </div>
          <div className="truncate text-[10.5px] text-muted-foreground">
            {t('nav.company')}
          </div>
        </div>
      </div>
    );
  }

  return (
    <Select
      value={current.id}
      onValueChange={(value) => {
        localStorage.setItem(COMPANY_ID_KEY, value);
        setCurrentId(value);
        window.location.reload();
      }}
      disabled={lockNav}
    >
      <SelectTrigger
        className="mt-1.5 h-auto w-full rounded-[9px] border border-border bg-[#161b21] px-2 py-2 text-left shadow-none focus:ring-0 [&>svg]:text-muted-foreground"
        title={lockNav ? t('sync.posNavLocked') : t('nav.company')}
      >
        <div className="min-w-0">
          <div className="truncate text-[12.5px] font-semibold leading-[1.15]">
            {current.name}
          </div>
          <div className="truncate text-[10.5px] text-muted-foreground">
            {t('nav.company')}
          </div>
        </div>
      </SelectTrigger>
      <SelectContent>
        {companies.map((company) => (
          <SelectItem key={company.id} value={company.id}>
            {company.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
