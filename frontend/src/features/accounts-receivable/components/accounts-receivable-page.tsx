'use client';

import { useState } from 'react';
import { FinancesWorkspace } from '@/features/finances/components/finances-workspace';
import { CasheaReceivablesPanel } from '@/features/cashea-receivables/components/cashea-receivables-panel';
import { SegmentedTabs } from '@/features/reference-crud/components/segmented-tabs';
import { RoleGuard } from '@/components/ui/role-guard';
import { useI18n } from '@/i18n';

export default function AccountsReceivablePage() {
  const { t } = useI18n();
  const [tab, setTab] = useState<'customers' | 'cashea'>('customers');

  return (
    <div className="space-y-3">
      <RoleGuard minLevel={60}>
        <SegmentedTabs
          value={tab}
          onChange={setTab}
          options={[
            { value: 'customers', label: t('accountsReceivable.tab.customers') },
            { value: 'cashea', label: t('accountsReceivable.tab.cashea') },
          ]}
        />
      </RoleGuard>
      {tab === 'cashea' ? (
        <RoleGuard minLevel={60}>
          <CasheaReceivablesPanel />
        </RoleGuard>
      ) : (
        <FinancesWorkspace kind="receivable" />
      )}
    </div>
  );
}
