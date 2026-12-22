import { describe, expect, it } from 'vitest';
import {
  buildCategoryRows,
  descendantIds,
  filterCategories,
} from '../category-tree';
import type { Category } from '../../models/category.model';

const categories: Category[] = [
  {
    id: 'c1',
    name: 'Bebidas',
    available: true,
    productCount: 4,
    createdAt: '',
    updatedAt: '',
  },
  {
    id: 'c2',
    name: 'Café',
    idParent: 'c1',
    parent: { id: 'c1', name: 'Bebidas' },
    available: true,
    productCount: 2,
    createdAt: '',
    updatedAt: '',
  },
  {
    id: 'c3',
    name: 'Snacks',
    available: false,
    productCount: 1,
    createdAt: '',
    updatedAt: '',
  },
];

describe('category tree', () => {
  it('nests children under parents in hierarchy view', () => {
    const rows = buildCategoryRows(categories, 'hierarchy');
    expect(rows.map((row) => row.name)).toEqual(['Bebidas', 'Café', 'Snacks']);
    expect(rows[1].depth).toBe(1);
    expect(rows[0].childCount).toBe(1);
  });

  it('filters inactive categories and descendants', () => {
    expect(filterCategories(categories, 'inactive', '').map((row) => row.id)).toEqual(['c3']);
    expect(filterCategories(categories, 'children', 'caf').map((row) => row.id)).toEqual(['c2']);
    expect([...descendantIds(categories, 'c1')]).toEqual(['c2']);
  });
});
