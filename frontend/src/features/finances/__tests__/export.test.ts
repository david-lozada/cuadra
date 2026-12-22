import { describe, expect, it } from 'vitest';
import { buildCsv, buildExcelXml } from '../lib/export';

const columns = [
  { key: 'party', label: 'Cliente' },
  { key: 'balance', label: 'Saldo' },
];

describe('finance export helpers', () => {
  it('builds CSV with escaped commas', () => {
    const csv = buildCsv(columns, [{ party: 'Abasto, El Rosal', balance: 12.5 }]);
    expect(csv).toContain('Cliente,Saldo');
    expect(csv).toContain('"Abasto, El Rosal",12.5');
  });

  it('builds Excel XML with numeric cells', () => {
    const xml = buildExcelXml(columns, [{ party: 'Panadería', balance: 20 }], 'CxC');
    expect(xml).toContain('ss:Type="Number">20');
    expect(xml).toContain('Panadería');
    expect(xml).toContain('ss:Name="CxC"');
  });
});
