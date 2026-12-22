'use client';

import { useEffect, useMemo, useState } from 'react';
import { useProducts } from '@/features/products/hooks/use-products';
import { useStocks } from '@/features/stocks/hooks/use-stocks';
import { categoryService } from '@/features/categories/services/category.service';
import { exchangeRateService } from '@/features/exchange-rates/services/exchange-rate.service';
import {
  inventoryStatus,
  inventoryValueVes,
  matchesInventoryFilter,
  sortInventory,
  type InventoryFilter,
  type InventorySort,
} from '@/features/stocks/lib/inventory-status';

const PAGE_SIZE = 12;

export function useInventoryCatalog() {
  const products = useProducts();
  const stocks = useStocks();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<InventoryFilter>('all');
  const [categoryId, setCategoryId] = useState('all');
  const [sort, setSort] = useState<InventorySort>('status');
  const [page, setPage] = useState(1);
  const [checkedIds, setCheckedIds] = useState<Set<string>>(new Set());
  const [categories, setCategories] = useState<{ id: string; name: string }[]>([]);
  const [categoriesUnavailable, setCategoriesUnavailable] = useState(false);
  const [bcvRate, setBcvRate] = useState(0);

  useEffect(() => {
    categoryService.getAll().then((rows) => {
      setCategories(rows.map((c) => ({ id: c.id, name: c.name })));
      setCategoriesUnavailable(false);
    }).catch(() => {
      setCategories([]);
      setCategoriesUnavailable(true);
    });
    exchangeRateService.getLatest().then((day) => {
      if (day?.rateBcvUsd) setBcvRate(day.rateBcvUsd);
    }).catch(() => {
      setBcvRate(0);
    });
  }, []);

  const counts = useMemo(() => {
    const low = products.items.filter((p) => inventoryStatus(p) === 'low').length;
    const out = products.items.filter((p) => inventoryStatus(p) === 'out').length;
    const available = products.items.filter((p) => inventoryStatus(p) === 'available').length;
    const categoryIds = new Set<string>();
    for (const product of products.items) {
      if (product.idCategory) categoryIds.add(product.idCategory);
    }
    return { low, out, available, categoryCount: categoryIds.size, total: products.items.length };
  }, [products.items]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const rows = products.items.filter((product) => {
      if (!matchesInventoryFilter(product, filter)) return false;
      if (categoryId !== 'all' && product.idCategory !== categoryId) return false;
      if (!q) return true;
      return `${product.name} ${product.code}`.toLowerCase().includes(q);
    });
    return sortInventory(rows, sort);
  }, [products.items, filter, categoryId, search, sort]);

  useEffect(() => {
    setPage(1);
  }, [search, filter, categoryId, sort]);

  const toggleCheck = (id: string) => {
    setCheckedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const pageRows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const toggleCheckAll = () => {
    setCheckedIds((prev) => {
      if (pageRows.every((row) => prev.has(row.id))) return new Set();
      return new Set(pageRows.map((row) => row.id));
    });
  };

  return {
    products,
    stocks,
    loading: products.isLoading || stocks.isLoading,
    search,
    setSearch,
    filter,
    setFilter,
    categoryId,
    setCategoryId,
    sort,
    setSort,
    page,
    setPage,
    pageSize: PAGE_SIZE,
    checkedIds,
    toggleCheck,
    toggleCheckAll,
    categories,
    categoriesUnavailable,
    bcvRate,
    counts,
    filtered,
    pageRows,
    inventoryValue: inventoryValueVes(products.items),
  };
}
