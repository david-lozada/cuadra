'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Search } from 'lucide-react';
import { useI18n } from '@/i18n';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import apiClient from '@/lib/api/api-client';
import { customerService } from '@/features/customers/services/customer.service';
import type { NavGroup } from '@/config/navigation.config';
import { filterCommandItems, type CommandItem } from './command-items';

interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  groups: NavGroup[];
  canOpenPos: boolean;
  enableTenantSearch?: boolean;
}

export function CommandPalette({
  open,
  onOpenChange,
  groups,
  canOpenPos,
  enableTenantSearch = true,
}: CommandPaletteProps) {
  const { t } = useI18n();
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [remoteItems, setRemoteItems] = useState<CommandItem[]>([]);

  const handleOpenChange = (next: boolean) => {
    if (!next) {
      setQuery('');
      setRemoteItems([]);
    }
    onOpenChange(next);
  };

  const moduleItems = useMemo<CommandItem[]>(
    () =>
      groups.flatMap((group) =>
        group.items.map((item) => ({
          id: item.key,
          label: t(item.label),
          href: item.path,
          group: 'modules' as const,
          keywords: [item.key, item.path],
        })),
      ),
    [groups, t],
  );

  const canAskAssistant = groups.some((group) =>
    group.items.some((item) => item.key === 'assistant'),
  );

  const actionItems = useMemo<CommandItem[]>(() => {
    const actions: CommandItem[] = [];
    if (canAskAssistant) {
      actions.push({
        id: 'ask',
        label: t('nav.assistant'),
        href: '/assistant',
        group: 'actions',
      });
    }
    if (canOpenPos) {
      actions.unshift({
        id: 'open-pos',
        label: t('shell.openPos'),
        href: '/pos',
        group: 'actions',
        keywords: ['pos', 'caja', 'venta'],
      });
    }
    return enableTenantSearch ? actions : [];
  }, [canAskAssistant, canOpenPos, enableTenantSearch, t]);

  useEffect(() => {
    const needle = query.trim();
    if (!open) return;
    if (!enableTenantSearch || needle.length < 2) {
      setRemoteItems([]);
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(() => {
      void (async () => {
        const results: CommandItem[] = [];
        try {
          const products = await apiClient.get('/products', {
            params: { search: needle, limit: 6 },
          });
          const rows = (products.data.data ?? []) as Array<{ id: string; name: string; code?: string }>;
          rows.forEach((product) => {
            results.push({
              id: `product-${product.id}`,
              label: product.name,
              href: '/products',
              group: 'results',
              keywords: [product.code ?? '', t('nav.products')],
            });
          });
        } catch {
          // Product search is optional; module navigation still works.
        }

        try {
          const customers = await customerService.getAll();
          customers
            .filter((customer) =>
              `${customer.firstName} ${customer.lastName} ${customer.idCardNumber}`
                .toLowerCase()
                .includes(needle.toLowerCase()),
            )
            .slice(0, 6)
            .forEach((customer) => {
              results.push({
                id: `customer-${customer.id}`,
                label: `${customer.firstName} ${customer.lastName}`,
                href: '/customers',
                group: 'results',
                keywords: [customer.idCardNumber, t('nav.customers')],
              });
            });
        } catch {
          // Customer search is optional.
        }

        try {
          const sales = await apiClient.get('/sales', { params: { limit: 20 } });
          const rows = (sales.data.data ?? []) as Array<{
            id: string;
            code?: string;
            customer?: { firstName?: string; lastName?: string };
          }>;
          rows
            .filter((sale) => {
              const haystack = `${sale.code ?? ''} ${sale.customer?.firstName ?? ''} ${sale.customer?.lastName ?? ''}`.toLowerCase();
              return haystack.includes(needle.toLowerCase());
            })
            .slice(0, 6)
            .forEach((sale) => {
              results.push({
                id: `sale-${sale.id}`,
                label: sale.code ?? sale.id,
                href: '/pos',
                group: 'results',
                keywords: [t('shell.sale')],
              });
            });
        } catch {
          // Sales search is optional and plan-gated.
        }

        if (!cancelled) setRemoteItems(results);
      })();
    }, 200);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, query, t, enableTenantSearch]);

  const visible = filterCommandItems(query, [...actionItems, ...moduleItems]);
  const combined = [...visible, ...remoteItems];

  const go = (href: string) => {
    handleOpenChange(false);
    router.push(href);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="gap-0 overflow-hidden border-border bg-card p-0 sm:max-w-lg" showCloseButton={false} keyboardNavigation={false}>
        <DialogHeader className="sr-only">
          <DialogTitle>{t('shell.searchTitle')}</DialogTitle>
          <DialogDescription>{t('shell.searchPlaceholder')}</DialogDescription>
        </DialogHeader>
        <div className="flex items-center gap-2 border-b border-border px-3">
          <Search className="h-4 w-4 text-muted-foreground" />
          <Input
            autoFocus
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t('shell.searchPlaceholder')}
            className="h-12 border-0 bg-transparent px-0 shadow-none focus-visible:ring-0"
          />
          <kbd className="rounded border border-border bg-elevated px-1.5 py-0.5 text-[10.5px] text-muted-foreground">
            Esc
          </kbd>
        </div>
        <div className="max-h-80 overflow-y-auto p-2">
          {combined.length === 0 ? (
            <p className="px-2 py-6 text-center text-sm text-muted-foreground">
              {t('common.noResults')}
            </p>
          ) : (
            combined.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => go(item.href)}
                className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm text-foreground hover:bg-elevated"
              >
                <span>{item.label}</span>
                <span className="text-[11px] uppercase tracking-wide text-muted-foreground">
                  {t(`shell.commandGroup.${item.group}`)}
                </span>
              </button>
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function CommandSearchTrigger({ onClick }: { onClick: () => void }) {
  const { t } = useI18n();
  return (
    <button
      type="button"
      onClick={onClick}
      className="ml-auto hidden h-[34px] w-[340px] items-center gap-2 rounded-lg border border-border bg-sidebar px-2.5 text-[12.5px] text-[#7d8b99] md:flex"
    >
      <Search className="h-[15px] w-[15px]" />
      <span className="truncate">{t('shell.searchPlaceholder')}</span>
      <kbd className="ml-auto rounded-[5px] border border-border bg-card px-1.5 py-px text-[10.5px] text-muted-foreground">
        ⌘K
      </kbd>
    </button>
  );
}
