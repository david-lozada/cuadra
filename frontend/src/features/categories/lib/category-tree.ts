import type { Category } from '../models/category.model';

export type CategoryFilter = 'all' | 'parents' | 'children' | 'inactive';
export type CategoryView = 'hierarchy' | 'flat';

export interface CategoryRow extends Category {
  depth: number;
  childCount: number;
  productCount: number;
}

export function categoryProductCount(category: Category): number {
  return category.productCount ?? category._count?.products ?? 0;
}

export function withProductCounts(
  categories: Category[],
  counts: Record<string, number>,
): Category[] {
  return categories.map((category) => ({
    ...category,
    productCount: categoryProductCount(category) || counts[category.id] || 0,
  }));
}

function matchesSearch(category: Category, search: string): boolean {
  if (!search) return true;
  const haystack = `${category.name} ${category.description ?? ''} ${category.parent?.name ?? ''}`.toLowerCase();
  return haystack.includes(search);
}

export function filterCategories(
  categories: Category[],
  filter: CategoryFilter,
  search: string,
): Category[] {
  const needle = search.trim().toLowerCase();
  return categories.filter((category) => {
    if (!matchesSearch(category, needle)) return false;
    if (filter === 'parents') return !category.idParent;
    if (filter === 'children') return Boolean(category.idParent);
    if (filter === 'inactive') return !category.available;
    return true;
  });
}

export function buildCategoryRows(
  categories: Category[],
  view: CategoryView,
): CategoryRow[] {
  const childCount = new Map<string, number>();
  for (const category of categories) {
    if (!category.idParent) continue;
    childCount.set(category.idParent, (childCount.get(category.idParent) ?? 0) + 1);
  }

  const decorate = (category: Category, depth: number): CategoryRow => ({
    ...category,
    depth,
    childCount: childCount.get(category.id) ?? 0,
    productCount: categoryProductCount(category),
  });

  if (view === 'flat') {
    return [...categories]
      .sort((a, b) => a.name.localeCompare(b.name, 'es'))
      .map((category) => decorate(category, 0));
  }

  const byParent = new Map<string | null, Category[]>();
  const ids = new Set(categories.map((category) => category.id));
  for (const category of categories) {
    const parentId = category.idParent && ids.has(category.idParent) ? category.idParent : null;
    const list = byParent.get(parentId) ?? [];
    list.push(category);
    byParent.set(parentId, list);
  }
  for (const list of byParent.values()) {
    list.sort((a, b) => a.name.localeCompare(b.name, 'es'));
  }

  const rows: CategoryRow[] = [];
  const walk = (parentId: string | null, depth: number) => {
    for (const category of byParent.get(parentId) ?? []) {
      rows.push(decorate(category, depth));
      walk(category.id, depth + 1);
    }
  };
  walk(null, 0);
  return rows;
}

export function descendantIds(categories: Category[], rootId: string): Set<string> {
  const ids = new Set<string>();
  const walk = (id: string) => {
    for (const category of categories) {
      if (category.idParent === id && !ids.has(category.id)) {
        ids.add(category.id);
        walk(category.id);
      }
    }
  };
  walk(rootId);
  return ids;
}
