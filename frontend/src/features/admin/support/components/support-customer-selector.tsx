'use client';

import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Search, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { FloatingPortal, useAnchoredMenuStyle } from '@/components/ui/floating-portal';
import { FLOATING_LAYER_CLASS } from '@/lib/overlay';
import { useI18n } from '@/i18n';
import { AdminUser } from '@/features/admin/users/models/admin-user.model';
import {
  customerDisplayName,
  filterSupportCustomers,
} from '../lib/filter-support-customers';

const PAGE_LIMIT = 100;
const SEARCH_DEBOUNCE_MS = 250;

export interface SupportCustomerPage {
  data: AdminUser[];
  total: number;
}

export interface SupportCustomerSelectorProps {
  value: AdminUser | null;
  onChange: (user: AdminUser | null) => void;
  loadCustomers: (params: { search?: string; limit?: number }) => Promise<SupportCustomerPage>;
  disabled?: boolean;
}

function customerBadges(user: AdminUser): string[] {
  const badges: string[] = [];
  const organization = user.organizations?.[0];
  if (organization?.organization.name) badges.push(organization.organization.name);
  const roleName = organization?.role.name ?? user.role?.name;
  if (roleName) badges.push(roleName);
  return badges;
}

export function SupportCustomerSelector({
  value,
  onChange,
  loadCustomers,
  disabled = false,
}: SupportCustomerSelectorProps) {
  const { t } = useI18n();
  const listId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const requestIdRef = useRef(0);
  const lastServerQueryRef = useRef<string | null>(null);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const menuStyle = useAnchoredMenuStyle(rootRef, open);
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState<AdminUser[]>([]);
  const [catalogComplete, setCatalogComplete] = useState(false);
  const [ready, setReady] = useState(false);
  const [highlighted, setHighlighted] = useState(0);

  const visibleCustomers = useMemo(
    () => filterSupportCustomers(loaded, query),
    [loaded, query],
  );

  useEffect(() => {
    let cancelled = false;
    const requestId = ++requestIdRef.current;
    setLoading(true);
    loadCustomers({ limit: PAGE_LIMIT })
      .then((page) => {
        if (cancelled || requestId !== requestIdRef.current) return;
        setLoaded(page.data);
        setCatalogComplete(page.data.length >= page.total);
        setHighlighted(0);
        setReady(true);
      })
      .catch(() => {
        if (cancelled || requestId !== requestIdRef.current) return;
        setLoaded([]);
        setCatalogComplete(true);
        setReady(true);
      })
      .finally(() => {
        if (!cancelled && requestId === requestIdRef.current) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [loadCustomers]);

  useEffect(() => {
    if (!ready || catalogComplete) return;
    const needle = query.trim();
    if (needle === '' && lastServerQueryRef.current === null) {
      lastServerQueryRef.current = '';
      return;
    }
    lastServerQueryRef.current = needle;
    const handle = window.setTimeout(() => {
      const requestId = ++requestIdRef.current;
      setLoading(true);
      loadCustomers({ search: needle || undefined, limit: PAGE_LIMIT })
        .then((page) => {
          if (requestId !== requestIdRef.current) return;
          setLoaded(page.data);
          setHighlighted(0);
        })
        .catch(() => {
          if (requestId !== requestIdRef.current) return;
          setLoaded([]);
        })
        .finally(() => {
          if (requestId === requestIdRef.current) setLoading(false);
        });
    }, needle ? SEARCH_DEBOUNCE_MS : 0);
    return () => window.clearTimeout(handle);
  }, [catalogComplete, loadCustomers, query, ready]);

  useEffect(() => {
    function handlePointerDown(event: MouseEvent) {
      const target = event.target as Node;
      if (rootRef.current?.contains(target) || contentRef.current?.contains(target)) {
        return;
      }
      setOpen(false);
    }
    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, []);

  useEffect(() => {
    if (!open || value) return;
    function handleEscape(event: globalThis.KeyboardEvent) {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopImmediatePropagation();
      setOpen(false);
    }
    window.addEventListener('keydown', handleEscape, true);
    return () => window.removeEventListener('keydown', handleEscape, true);
  }, [open, value]);

  const selectCustomer = (user: AdminUser) => {
    onChange(user);
    setQuery('');
    setOpen(false);
  };

  const clear = () => {
    if (value) onChange(null);
    setQuery('');
    setOpen(true);
    queueMicrotask(() => inputRef.current?.focus());
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setOpen(true);
      setHighlighted((prev) =>
        visibleCustomers.length === 0 ? 0 : Math.min(prev + 1, visibleCustomers.length - 1),
      );
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setOpen(true);
      setHighlighted((prev) => Math.max(prev - 1, 0));
    } else if (event.key === 'Enter' && open && visibleCustomers[highlighted]) {
      event.preventDefault();
      selectCustomer(visibleCustomers[highlighted]);
    } else if (event.key === 'Escape') {
      if (open) {
        event.preventDefault();
        event.stopPropagation();
        setOpen(false);
      }
    }
  };

  const showClear = Boolean(query) || Boolean(value);

  if (value) {
    return (
      <div
        ref={rootRef}
        className="flex items-center gap-3 rounded-xl border border-[#2e3843] bg-[#14181d] px-3 py-2"
      >
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-medium text-[#e6edf3]">{customerDisplayName(value)}</div>
          <div className="truncate text-xs text-[#93a1ae]">{value.email}</div>
          <div className="mt-1 flex flex-wrap gap-1">
            {customerBadges(value).map((badge) => (
              <Badge
                key={badge}
                variant="outline"
                className="border-[#14B8A6]/40 bg-[#132B2B] text-[#5EEAD4]"
              >
                {badge}
              </Badge>
            ))}
          </div>
        </div>
        <button
          type="button"
          onClick={clear}
          disabled={disabled}
          aria-label={t('admin.support.clearCustomer')}
          className="rounded-md p-1 text-[#93a1ae] transition-colors hover:bg-[#262e37] hover:text-[#5EEAD4]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    );
  }

  return (
    <div ref={rootRef} className="relative">
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#5EEAD4]" />
        <Input
          ref={inputRef}
          id="support-user-search"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-label={t('admin.support.searchUser')}
          autoFocus
          disabled={disabled}
          value={query}
          placeholder={t('admin.support.searchPlaceholder')}
          className="border-[#2e3843] bg-[#0B0F14] pr-9 pl-9 text-[#e6edf3] placeholder:text-[#93a1ae] focus-visible:border-[#14B8A6] focus-visible:ring-[#14B8A6]/40"
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
            setHighlighted(0);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={handleKeyDown}
        />
        {showClear && (
          <button
            type="button"
            onClick={clear}
            disabled={disabled}
            aria-label={t('common.clearSearch')}
            className="absolute top-1/2 right-2 -translate-y-1/2 rounded-md p-1 text-[#93a1ae] transition-colors hover:bg-[#262e37] hover:text-[#5EEAD4]"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
      {open && (
        <FloatingPortal>
        <div
          ref={contentRef}
          id={listId}
          role="listbox"
          aria-label={t('admin.support.selectUser')}
          style={menuStyle}
          className={`${FLOATING_LAYER_CLASS} max-h-64 overflow-y-auto rounded-xl border border-[#2e3843] bg-[#14181d] p-1 shadow-none`}
        >
          {loading && visibleCustomers.length === 0 ? (
            <div className="px-3 py-4 text-center text-sm text-[#93a1ae]">{t('common.searching')}</div>
          ) : visibleCustomers.length === 0 ? (
            <div className="px-3 py-4 text-center text-sm text-[#93a1ae]">{t('admin.support.noUsers')}</div>
          ) : (
            visibleCustomers.map((user, index) => (
              <button
                key={user.id}
                type="button"
                role="option"
                aria-selected={highlighted === index}
                onMouseEnter={() => setHighlighted(index)}
                onClick={() => selectCustomer(user)}
                className={`flex w-full flex-col items-start gap-0.5 rounded-lg px-3 py-2 text-left ${
                  highlighted === index ? 'bg-[#132B2B] text-[#e6edf3]' : 'text-[#e6edf3] hover:bg-[#1c2229]'
                }`}
              >
                <span className="text-sm font-medium">{customerDisplayName(user)}</span>
                <span className="text-xs text-[#93a1ae]">{user.email}</span>
                <span className="mt-1 flex flex-wrap gap-1">
                  {customerBadges(user).map((badge) => (
                    <Badge
                      key={`${user.id}-${badge}`}
                      variant="outline"
                      className="border-[#14B8A6]/40 bg-[#132B2B] text-[#5EEAD4]"
                    >
                      {badge}
                    </Badge>
                  ))}
                </span>
              </button>
            ))
          )}
        </div>
        </FloatingPortal>
      )}
    </div>
  );
}
