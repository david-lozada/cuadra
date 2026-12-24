import { describe, expect, it } from 'vitest';
import {
  autoMapColumns,
  mapImportRows,
  parseCsvText,
  validateMappedRows,
} from '@/features/products/lib/product-import';

describe('product import column mapping', () => {
  it('auto-detects Spanish and English headers', () => {
    const mapping = autoMapColumns([
      'Código',
      'Nombre',
      'Marca',
      'Categoría',
      'Costo',
      'PVP',
      'Mínimo',
      'Existencia',
    ]);

    expect(mapping.code).toBe('Código');
    expect(mapping.name).toBe('Nombre');
    expect(mapping.brandName).toBe('Marca');
    expect(mapping.categoryName).toBe('Categoría');
    expect(mapping.costUsd).toBe('Costo');
    expect(mapping.dollarPrice).toBe('PVP');
    expect(mapping.minStock).toBe('Mínimo');
    expect(mapping.initialStock).toBe('Existencia');
  });

  it('maps SKU, Barras, Producto and Precio aliases', () => {
    const mapping = autoMapColumns(['SKU', 'Producto', 'Precio', 'Stock']);
    expect(mapping.code).toBe('SKU');
    expect(mapping.name).toBe('Producto');
    expect(mapping.dollarPrice).toBe('Precio');
    expect(mapping.initialStock).toBe('Stock');
  });

  it('prefers minStock over a generic stock column', () => {
    const mapping = autoMapColumns(['name', 'pvpUsd', 'stock', 'minStock']);
    expect(mapping.minStock).toBe('minStock');
    expect(mapping.initialStock).toBe('stock');
  });
});

describe('product import CSV parsing', () => {
  it('parses a Cuadra template CSV into headers and rows', () => {
    const csv = [
      'code,name,brand,category,costUsd,pvpUsd,minStock,initialStock',
      'CAF-001,Cafe molido,Fama,Bebidas,1.20,2.50,5,12',
      ',Sin codigo,Marca,Snacks,0.80,1.40,3,0',
    ].join('\n');

    const parsed = parseCsvText(csv);
    expect(parsed.headers).toEqual([
      'code',
      'name',
      'brand',
      'category',
      'costUsd',
      'pvpUsd',
      'minStock',
      'initialStock',
    ]);
    expect(parsed.rows).toHaveLength(2);
    expect(parsed.rows[0].name).toBe('Cafe molido');
    expect(parsed.rows[1].code).toBe('');
  });

  it('maps and validates preview rows, flagging missing name and price', () => {
    const parsed = parseCsvText(
      ['Codigo,Nombre,PVP', 'CAF-1,Cafe,2.5', 'BAD-1,,1', 'TE-1,Te,'].join('\n'),
    );
    const mapping = autoMapColumns(parsed.headers);
    const mapped = mapImportRows(parsed.rows, mapping);
    const preview = validateMappedRows(mapped);

    expect(preview[0].status).toBe('valid');
    expect(preview[0].payload.name).toBe('Cafe');
    expect(preview[0].payload.dollarPrice).toBe(2.5);
    expect(preview[1].status).toBe('error');
    expect(preview[1].issues).toContain('name');
    expect(preview[2].status).toBe('error');
    expect(preview[2].issues).toContain('dollarPrice');
  });
});
