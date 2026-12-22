'use client';

import { useEffect, useState } from 'react';
import { Building2, Check, ChevronDown } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { useI18n } from '@/i18n';
import { usePosNavLock } from '@/lib/sync/hooks/use-pos-nav-lock';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import apiClient from '@/lib/api/api-client';
import { useAuth } from '@/providers/auth-provider';
import {
  useCompanyStore,
  type AccessibleCompany,
} from '@/stores/company-store';
import { invalidateCompanyScopedQueries } from '@/lib/company/invalidate-company-queries';
import { syncEngine } from '@/lib/sync/sync-engine';
import { cn } from '@/lib/utils';

interface CompanySwitcherProps {
  collapsed?: boolean;
}

export function CompanySwitcher({ collapsed = false }: CompanySwitcherProps) {
  const { currentOrg } = useAuth();
  const { t } = useI18n();
  const { lockNav } = usePosNavLock();
  const queryClient = useQueryClient();
  const companies = useCompanyStore((s) => s.companies);
  const currentId = useCompanyStore((s) => s.currentCompanyId);
  const setCompanies = useCompanyStore((s) => s.setCompanies);
  const setCurrentCompanyId = useCompanyStore((s) => s.setCurrentCompanyId);
  const reset = useCompanyStore((s) => s.reset);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!currentOrg) {
      reset();
      return;
    }
    let cancelled = false;
    void apiClient
      .get('/companies/my')
      .then((response) => {
        if (cancelled) return;
        const rows = (response.data.data ?? []) as AccessibleCompany[];
        setCompanies(rows);
      })
      .catch(() => {
        if (!cancelled) setCompanies([]);
      });
    return () => {
      cancelled = true;
    };
  }, [currentOrg, reset, setCompanies]);

  if (!currentOrg || companies.length === 0) return null;

  const current = companies.find((row) => row.id === currentId) ?? companies[0];
  const canSwitch = companies.length > 1 && !lockNav;

  const switchCompany = async (companyId: string) => {
    if (companyId === current.id) return;
    setCurrentCompanyId(companyId);
    await invalidateCompanyScopedQueries(queryClient);
    await syncEngine.onCompanySwitch();
  };

  const pill = (
    <button
      type="button"
      disabled={!canSwitch}
      aria-label={current.name}
      title={lockNav ? t('sync.posNavLocked') : current.name}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border border-[rgba(94,234,212,0.28)] bg-[#132B2B] text-left text-[#5EEAD4] shadow-none transition-colors',
        collapsed
          ? 'h-8 w-8 justify-center px-0'
          : 'mt-1.5 h-8 w-full px-2.5',
        canSwitch ? 'hover:border-[rgba(94,234,212,0.5)]' : 'cursor-default',
      )}
    >
      <Building2 className="h-3.5 w-3.5 shrink-0" />
      {!collapsed && (
        <>
          <span className="min-w-0 flex-1 truncate text-[12px] font-semibold leading-none text-[#E8F8F5]">
            {current.name}
          </span>
          {companies.length > 1 && (
            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#5EEAD4]/80" />
          )}
        </>
      )}
    </button>
  );

  if (!canSwitch) {
    if (collapsed) {
      return (
        <Tooltip>
          <TooltipTrigger asChild>{pill}</TooltipTrigger>
          <TooltipContent side="right">{current.name}</TooltipContent>
        </Tooltip>
      );
    }
    return pill;
  }

  const menu = (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>{pill}</DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        className="min-w-[180px] rounded-xl border-[#222a33] bg-[#161b21] p-1"
      >
        {companies.map((company) => (
          <DropdownMenuItem
            key={company.id}
            className="flex items-center gap-2 rounded-lg text-[12.5px]"
            onSelect={() => {
              void switchCompany(company.id);
            }}
          >
            <Building2 className="h-3.5 w-3.5 text-[#5EEAD4]" />
            <span className="min-w-0 flex-1 truncate">{company.name}</span>
            {company.id === current.id && (
              <Check className="h-3.5 w-3.5 text-[#5EEAD4]" />
            )}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );

  if (!collapsed) return menu;

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="inline-flex">{menu}</span>
      </TooltipTrigger>
      <TooltipContent side="right">{current.name}</TooltipContent>
    </Tooltip>
  );
}
