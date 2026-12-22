'use client';

import {
  useState,
  useEffect,
  useMemo,
  useRef,
  forwardRef,
  useImperativeHandle,
  type KeyboardEvent,
} from 'react';
import { Barcode, Loader2, Pause, Search } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { useI18n } from '@/i18n';
import { cn } from '@/lib/utils';
import { localDb, type LocalProduct } from '@/lib/sync/db';
import { syncEngine } from '@/lib/sync/sync-engine';
import { ProductCard } from './product-card';

interface ProductGridProps {
  onAddToCart: (product: LocalProduct) => void;
  refreshTrigger?: number;
  exchangeRate: number;
  parkedCount?: number;
  onOpenParked?: () => void;
}

export interface ProductGridHandle {
  focusSearch: () => void;
}

const ALL = '__all__';

export const ProductGrid = forwardRef<ProductGridHandle, ProductGridProps>(
  function ProductGrid({ onAddToCart, refreshTrigger, exchangeRate, parkedCount = 0, onOpenParked }: ProductGridProps, ref) {
    const { t } = useI18n();
    const [allProducts, setAllProducts] = useState<LocalProduct[]>([]);
    const [categoryMap, setCategoryMap] = useState<Record<string, string>>({});
    const [loading, setLoading] = useState(true);
    const [query, setQuery] = useState('');
    const [categoryId, setCategoryId] = useState(ALL);
    const [highlighted, setHighlighted] = useState(0);
    const [keyboardNav, setKeyboardNav] = useState(false);
    const [catalogTick, setCatalogTick] = useState(0);
    const inputRef = useRef<HTMLInputElement>(null);
    const listRef = useRef<HTMLDivElement>(null);
    const loadedOnce = useRef(false);

    useImperativeHandle(ref, () => ({
      focusSearch: () => inputRef.current?.focus(),
    }));

    useEffect(() => {
      if (!loadedOnce.current) setLoading(true);
      Promise.all([localDb.products.toArray(), localDb.categories.toArray()])
        .then(([products, cats]) => {
          setAllProducts(products);
          const map: Record<string, string> = {};
          for (const c of cats) map[c.id] = c.name;
          setCategoryMap(map);
        })
        .catch(console.warn)
        .finally(() => {
          loadedOnce.current = true;
          setLoading(false);
        });
    }, [refreshTrigger, catalogTick]);

    useEffect(() => {
      const unsubscribe = syncEngine.on('sync-complete', () => setCatalogTick((n) => n + 1));
      return () => {
        unsubscribe();
      };
    }, []);

    const chips = useMemo(() => {
      const counts = new Map<string, number>();
      for (const p of allProducts) {
        if (p.categoryId && categoryMap[p.categoryId]) {
          counts.set(p.categoryId, (counts.get(p.categoryId) ?? 0) + 1);
        }
      }
      return [...counts.entries()]
        .map(([id, count]) => ({ id, name: categoryMap[id], count }))
        .sort((a, b) => a.name.localeCompare(b.name, 'es'));
    }, [allProducts, categoryMap]);

    const filtered = useMemo(() => {
      let list = allProducts;
      if (categoryId !== ALL) {
        list = list.filter((p) => p.categoryId === categoryId);
      }
      const q = query.trim().toLowerCase();
      if (q) {
        list = list.filter(
          (p) =>
            p.name.toLowerCase().includes(q) ||
            (p.code?.toLowerCase().includes(q) ?? false),
        );
      }
      return [...list].sort((a, b) => a.name.localeCompare(b.name, 'es'));
    }, [allProducts, categoryId, query]);

    useEffect(() => {
      setHighlighted(0);
      setKeyboardNav(false);
    }, [query, categoryId, filtered.length]);

    useEffect(() => {
      const container = listRef.current;
      if (!container) return;
      const item = container.querySelector<HTMLElement>(`[data-card-index="${highlighted}"]`);
      item?.scrollIntoView({ block: 'nearest' });
    }, [highlighted]);

    const addProduct = (product: LocalProduct) => {
      if (product.stock <= 0) return;
      onAddToCart(product);
      inputRef.current?.focus();
    };

    const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
      if (filtered.length === 0) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
        e.preventDefault();
        setKeyboardNav(true);
        setHighlighted((i) => Math.min(i + 1, filtered.length - 1));
      } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
        e.preventDefault();
        setKeyboardNav(true);
        setHighlighted((i) => Math.max(i - 1, 0));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const exact = filtered.find((p) => p.code?.toLowerCase() === query.trim().toLowerCase());
        const product = exact ?? filtered[highlighted] ?? filtered[0];
        if (product) addProduct(product);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        setQuery('');
        setHighlighted(0);
      }
    };

    if (loading) {
      return (
        <div className="flex items-center justify-center py-12 text-[#93a1ae]">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          {t('pos.loading')}
        </div>
      );
    }

    return (
      <div className="flex h-full min-h-0 flex-col gap-3">
        <div className="flex shrink-0 gap-2.5">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-[17px] w-[17px] -translate-y-1/2 text-[#93a1ae]" />
            <Input
              ref={inputRef}
              id="pos-product-search-input"
              placeholder={t('pos.searchScan')}
              className="h-[46px] rounded-[10px] border-[1.5px] border-[#5eead4] bg-[#10141a] pr-[4.75rem] pl-10 text-sm text-[#e6edf3] shadow-[0_0_0_3px_rgba(94,234,212,.12)] placeholder:text-[#7d8b99] focus-visible:border-[#5eead4] focus-visible:ring-[#5eead4]/30 sm:pr-[168px]"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={handleKeyDown}
              autoComplete="off"
              autoFocus
            />
            <div className="pointer-events-none absolute top-1/2 right-2.5 flex -translate-y-1/2 items-center gap-2">
              <span className="flex items-center gap-1.5 border-l border-[#2e3843] pl-2 text-xs text-[#93a1ae] sm:pl-3">
                <Barcode className="h-4 w-4" aria-hidden />
                <b className="hidden font-semibold text-[#5eead4] sm:inline">{t('pos.scannerReady')}</b>
              </span>
              <kbd className="rounded-[5px] border border-[#2e3843] bg-[#1c2229] px-1.5 py-px text-[10.5px] text-[#93a1ae]">F1</kbd>
            </div>
          </div>
          {onOpenParked && (
            <button
              type="button"
              onClick={onOpenParked}
              className="inline-flex h-[46px] shrink-0 items-center gap-2 rounded-[10px] border border-[#2e3843] bg-[#1c2229] px-3.5 text-[12.5px] font-semibold text-[#e6edf3] hover:bg-[#262e37]"
            >
              <Pause className="h-[15px] w-[15px]" aria-hidden />
              <span className="hidden sm:inline">{t('pos.park.title')}</span>
              <span className="inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#262e37] px-1.5 text-[10.5px] font-semibold tabular-nums text-[#a9b6c2]">
                {parkedCount}
              </span>
            </button>
          )}
        </div>

        {chips.length > 0 && (
          <div className="flex shrink-0 gap-[7px] overflow-x-auto pb-0.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <Chip
              active={categoryId === ALL}
              onClick={() => setCategoryId(ALL)}
              label={t('pos.allCategories')}
              count={allProducts.length}
            />
            {chips.map((c) => (
              <Chip
                key={c.id}
                active={categoryId === c.id}
                onClick={() => setCategoryId(c.id)}
                label={c.name}
                count={c.count}
              />
            ))}
          </div>
        )}

        <div
          ref={listRef}
          className="min-h-0 flex-1 overflow-y-auto"
          role="listbox"
          aria-label={t('pos.searchScan')}
        >
          {filtered.length === 0 ? (
            <div className="px-3 py-10 text-center text-sm text-[#93a1ae]">
              {t('pos.searchEmpty')}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
              {filtered.map((product, index) => (
                <div key={product.id} data-card-index={index} role="option" aria-selected={keyboardNav && highlighted === index} className="min-w-0">
                  <ProductCard
                    product={product}
                    categoryName={product.categoryId ? categoryMap[product.categoryId] : undefined}
                    exchangeRate={exchangeRate}
                    highlighted={keyboardNav && highlighted === index}
                    onAdd={addProduct}
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  },
);

function Chip({
  label,
  count,
  active,
  onClick,
}: {
  label: string;
  count: number;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'inline-flex h-[30px] shrink-0 items-center gap-1.5 rounded-full border px-3 text-[12.5px] font-medium transition-colors',
        active
          ? 'border-[#5eead4] bg-[#5eead4] font-bold text-[#0b1f1c]'
          : 'border-[#2e3843] bg-[#1c2229] text-[#a9b6c2] hover:bg-[#262e37] hover:text-[#e6edf3]',
      )}
    >
      {label}
      <b className={cn('text-[10.5px] font-semibold tabular-nums', active ? 'text-[#0b1f1c]/70' : 'text-[#6b7886]')}>
        {count}
      </b>
    </button>
  );
}
