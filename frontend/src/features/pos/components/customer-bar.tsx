'use client';

import { forwardRef } from 'react';
import { User, UserPlus } from 'lucide-react';
import { useI18n } from '@/i18n';
import { CustomerSearch } from './customer-search';

interface CustomerBarProps {
  customerId?: string;
  customerName?: string;
  customerTaxId?: string;
  withholdingPercentage: number | null;
  onSelectCustomer: (id?: string, name?: string, taxId?: string, withholding?: number | null) => void;
  onClearCustomer: () => void;
  onQuickAdd: () => void;
}

export const CustomerBar = forwardRef<HTMLInputElement, CustomerBarProps>(
  function CustomerBar({ customerId, customerName, customerTaxId, withholdingPercentage, onSelectCustomer, onClearCustomer, onQuickAdd }: CustomerBarProps, ref) {
    const { t } = useI18n();
    const hasCustomer = !!(customerId && customerName);

    return (
      <div className="rounded-[9px] border border-[#2e3843] bg-[#161b21] px-2.5 py-2">
        {hasCustomer ? (
          <div className="flex items-center gap-2">
            <div className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[#262e37] text-[#93a1ae]">
              <User className="h-[15px] w-[15px]" aria-hidden />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[12.5px] font-semibold text-[#e6edf3]">{customerName}</p>
              <p className="truncate text-[11px] text-[#93a1ae]">
                {[customerTaxId, withholdingPercentage != null ? `${t('pos.withholding.agentBadge')} ${withholdingPercentage}%` : null]
                  .filter(Boolean)
                  .join(' · ') || t('pos.customer.noCustomer')}
              </p>
            </div>
            <button
              type="button"
              onClick={onClearCustomer}
              className="inline-flex h-[26px] items-center rounded-[7px] border border-[#2e3843] bg-[#1c2229] px-2 text-[11.5px] font-semibold text-[#e6edf3]"
            >
              {t('pos.customer.change')}
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <div className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[#262e37] text-[#93a1ae]">
              <User className="h-[15px] w-[15px]" aria-hidden />
            </div>
            <div className="min-w-0 flex-1">
              <CustomerSearch
                ref={ref}
                autoFocus={false}
                value={undefined}
                onChange={onSelectCustomer}
              />
            </div>
            <button
              type="button"
              onClick={onQuickAdd}
              aria-label={t('pos.customer.quickAdd')}
              className="inline-flex h-[26px] items-center gap-1 rounded-[7px] border border-[#2e3843] bg-[#1c2229] px-2 text-[11.5px] font-semibold text-[#e6edf3]"
            >
              <UserPlus className="h-3 w-3" aria-hidden />
              {t('pos.customer.change')}
            </button>
          </div>
        )}
      </div>
    );
  },
);
