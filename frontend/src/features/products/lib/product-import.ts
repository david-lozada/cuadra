import Papa from 'papaparse';
import { readSheet } from 'read-excel-file/browser';

export const IMPORT_BATCH_SIZE = 500;

export const IMPORT_FIELDS = [
  'code',
  'name',
  'brandName',
  'categoryName',
  'costUsd',
  'dollarPrice',
  'margin',
  'minStock',
  'initialStock',
  'available',
] as const;

export type ImportField = (typeof IMPORT_FIELDS)[number];

export type ColumnMapping = Record<ImportField, string>;

export interface ParsedSheet {
  headers: string[];
  rows: Record<string, string>[];
}

export interface MappedImportRow {
  row: number;
  code?: string;
  name?: string;
  brandName?: string;
  categoryName?: string;
  costUsd?: number;
  dollarPrice?: number;
  margin?: number;
  minStock?: number;
  initialStock?: number;
  available?: boolean;
}

export interface ImportPreviewRow {
  row: number;
  payload: MappedImportRow;
  status: 'valid' | 'warning' | 'error';
  issues: string[];
}

export interface BulkImportRowPayload {
  row: number;
  code?: string;
  name: string;
  costUsd?: number;
  dollarPrice: number;
  margin?: number;
  categoryName?: string;
  brandName?: string;
  minStock?: number;
  initialStock?: number;
  available?: boolean;
}

export interface BulkImportSummary {
  created: number;
  updated: number;
  skipped: number;
  errors: Array<{ row: number; code?: string; message: string }>;
}

const FIELD_ALIASES: Record<ImportField, string[]> = {
  code: [
    'code',
    'codigo',
    'sku',
    'barras',
    'barcode',
    'codigobarras',
    'ean',
  ],
  name: ['name', 'nombre', 'producto', 'product', 'descripcion', 'description'],
  brandName: ['brand', 'marca', 'brandname'],
  categoryName: ['category', 'categoria', 'categoryname'],
  costUsd: ['costusd', 'costo', 'cost', 'costobase', 'basecost'],
  dollarPrice: [
    'dollarprice',
    'pvp',
    'pvpUsd',
    'pvpusd',
    'precio',
    'price',
    'preciusd',
    'preciousd',
  ],
  margin: ['margin', 'margen'],
  minStock: ['minstock', 'minimo', 'stockminimo', 'minimum'],
  initialStock: [
    'initialstock',
    'existencia',
    'stockinicial',
    'stock',
    'qty',
    'cantidad',
  ],
  available: ['available', 'disponible', 'activo'],
};

export function emptyMapping(): ColumnMapping {
  return {
    code: '',
    name: '',
    brandName: '',
    categoryName: '',
    costUsd: '',
    dollarPrice: '',
    margin: '',
    minStock: '',
    initialStock: '',
    available: '',
  };
}

export function normalizeHeader(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^a-z0-9]+/g, '');
}

export function autoMapColumns(headers: string[]): ColumnMapping {
  const mapping = emptyMapping();
  const used = new Set<string>();
  const normalized = headers.map((header) => ({
    header,
    key: normalizeHeader(header),
  }));

  (['minStock', 'code', 'name', 'brandName', 'categoryName', 'costUsd', 'dollarPrice', 'margin', 'available', 'initialStock'] as ImportField[]).forEach(
    (field) => {
      const aliases = new Set(FIELD_ALIASES[field].map(normalizeHeader));
      const match = normalized.find(
        (item) => !used.has(item.header) && aliases.has(item.key),
      );
      if (match) {
        mapping[field] = match.header;
        used.add(match.header);
      }
    },
  );

  return mapping;
}

function cellToString(value: unknown): string {
  if (value == null) return '';
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  return String(value).trim();
}

function rowsFromMatrix(matrix: unknown[][]): ParsedSheet {
  if (matrix.length === 0) return { headers: [], rows: [] };
  const headers = matrix[0].map((cell, index) => {
    const label = cellToString(cell);
    return label || `column_${index + 1}`;
  });
  const rows = matrix.slice(1).flatMap((line) => {
    const record: Record<string, string> = {};
    let empty = true;
    headers.forEach((header, index) => {
      const value = cellToString(line[index]);
      record[header] = value;
      if (value) empty = false;
    });
    return empty ? [] : [record];
  });
  return { headers, rows };
}

export function parseCsvText(text: string): ParsedSheet {
  const parsed = Papa.parse<string[]>(text, {
    skipEmptyLines: 'greedy',
  });
  return rowsFromMatrix(parsed.data);
}

export async function parseImportFile(file: File): Promise<ParsedSheet> {
  const name = file.name.toLowerCase();
  if (name.endsWith('.xlsx')) {
    const sheet = await readSheet(file);
    return rowsFromMatrix(sheet);
  }
  const text = await file.text();
  return parseCsvText(text);
}

function parseNumber(value: string | undefined): number | undefined {
  if (value == null || value.trim() === '') return undefined;
  const normalized = value.trim().replace(',', '.');
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : Number.NaN;
}

function parseInteger(value: string | undefined): number | undefined {
  const parsed = parseNumber(value);
  if (parsed === undefined) return undefined;
  return parsed;
}

function parseBoolean(value: string | undefined): boolean | undefined {
  if (value == null || value.trim() === '') return undefined;
  const key = normalizeHeader(value);
  if (['true', '1', 'si', 'yes', 'activo'].includes(key)) return true;
  if (['false', '0', 'no', 'inactivo'].includes(key)) return false;
  return undefined;
}

export function mapImportRows(
  rows: Record<string, string>[],
  mapping: ColumnMapping,
): MappedImportRow[] {
  return rows.map((record, index) => {
    const read = (field: ImportField) =>
      mapping[field] ? record[mapping[field]] : '';
    return {
      row: index + 2,
      code: read('code') || undefined,
      name: read('name') || undefined,
      brandName: read('brandName') || undefined,
      categoryName: read('categoryName') || undefined,
      costUsd: parseNumber(read('costUsd')),
      dollarPrice: parseNumber(read('dollarPrice')),
      margin: parseNumber(read('margin')),
      minStock: parseInteger(read('minStock')),
      initialStock: parseInteger(read('initialStock')),
      available: parseBoolean(read('available')),
    };
  });
}

export function validateMappedRows(rows: MappedImportRow[]): ImportPreviewRow[] {
  return rows.map((payload) => {
    const issues: string[] = [];
    if (!payload.name?.trim()) issues.push('name');
    if (
      payload.dollarPrice === undefined ||
      Number.isNaN(payload.dollarPrice) ||
      payload.dollarPrice < 0
    ) {
      issues.push('dollarPrice');
    }
    if (
      payload.costUsd !== undefined &&
      (Number.isNaN(payload.costUsd) || payload.costUsd < 0)
    ) {
      issues.push('costUsd');
    }
    if (
      payload.initialStock !== undefined &&
      (!Number.isInteger(payload.initialStock) || payload.initialStock < 0)
    ) {
      issues.push('initialStock');
    }
    if (
      payload.minStock !== undefined &&
      (!Number.isInteger(payload.minStock) || payload.minStock < 0)
    ) {
      issues.push('minStock');
    }

    const warnings: string[] = [];
    if (!payload.code) warnings.push('code');

    return {
      row: payload.row,
      payload,
      status: issues.length > 0 ? 'error' : warnings.length > 0 ? 'warning' : 'valid',
      issues: [...issues, ...warnings],
    };
  });
}

export function toBulkImportPayload(
  preview: ImportPreviewRow[],
): BulkImportRowPayload[] {
  const payload: BulkImportRowPayload[] = [];
  for (const row of preview) {
    if (row.status === 'error') continue;
    payload.push({
      row: row.row,
      code: row.payload.code,
      name: row.payload.name!.trim(),
      costUsd: row.payload.costUsd ?? 0,
      dollarPrice: row.payload.dollarPrice!,
      margin: row.payload.margin,
      categoryName: row.payload.categoryName,
      brandName: row.payload.brandName,
      minStock: row.payload.minStock,
      initialStock: row.payload.initialStock,
      available: row.payload.available,
    });
  }
  return payload;
}

export function downloadProductImportTemplate(): void {
  const header = [
    'code',
    'name',
    'brand',
    'category',
    'costUsd',
    'pvpUsd',
    'minStock',
    'initialStock',
  ];
  const examples = [
    ['CAF-001', 'Cafe molido 250 g', 'Fama de America', 'Bebidas', '1.20', '2.50', '5', '12'],
    ['', 'Harina de maiz 1 kg', 'Polar', 'Alimentos', '0.80', '1.35', '8', '24'],
    ['GAL-010', 'Galletas de soda', 'Puig', 'Snacks', '0.45', '0.90', '10', '0'],
  ];
  const csv = [header.join(','), ...examples.map((row) => row.join(','))].join(
    '\n',
  );
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'plantilla-productos.csv';
  link.click();
  URL.revokeObjectURL(url);
}

export function chunkRows<T>(rows: T[], size = IMPORT_BATCH_SIZE): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < rows.length; i += size) {
    chunks.push(rows.slice(i, i + size));
  }
  return chunks;
}
