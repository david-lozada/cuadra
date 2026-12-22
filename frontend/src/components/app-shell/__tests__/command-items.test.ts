import { describe, expect, it } from 'vitest';
import { filterCommandItems, type CommandItem } from '../command-items';

const items: CommandItem[] = [
  { id: 'pos', label: 'Punto de Venta', href: '/pos', group: 'modules', keywords: ['pos', 'caja'] },
  { id: 'products', label: 'Productos', href: '/products', group: 'modules' },
  { id: 'open-pos', label: 'Abrir POS', href: '/pos', group: 'actions' },
];

describe('filterCommandItems', () => {
  it('returns every item when the query is empty', () => {
    expect(filterCommandItems('  ', items)).toHaveLength(3);
  });

  it('matches module labels and keywords', () => {
    expect(filterCommandItems('caja', items).map((item) => item.id)).toEqual(['pos']);
    expect(filterCommandItems('prod', items).map((item) => item.id)).toEqual(['products']);
  });
});
