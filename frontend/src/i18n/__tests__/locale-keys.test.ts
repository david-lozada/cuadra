import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { translate } from '@/i18n/i18n.service';
import es from '@/i18n/locales/es.json';
import en from '@/i18n/locales/en.json';

type LocaleTree = { [key: string]: string | LocaleTree };

const SRC_ROOT = path.resolve(process.cwd(), 'src');
const STATIC_KEY = /\b(?:t|tp)\(\s*(['"])([A-Za-z][\w]*(?:\.[\w]+)+)\1/g;

function flatten(tree: LocaleTree, prefix = ''): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(tree)) {
    const next = prefix ? `${prefix}.${key}` : key;
    if (typeof value === 'string') out[next] = value;
    else Object.assign(out, flatten(value, next));
  }
  return out;
}

function collectSourceFiles(dir: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...collectSourceFiles(full));
    else if (/\.(ts|tsx)$/.test(entry.name)) files.push(full);
  }
  return files;
}

function collectStaticKeys(files: string[]): Map<string, string[]> {
  const keys = new Map<string, string[]>();
  for (const file of files) {
    const lines = readFileSync(file, 'utf8').split('\n');
    lines.forEach((line, index) => {
      for (const match of line.matchAll(STATIC_KEY)) {
        const key = match[2];
        const location = `${path.relative(SRC_ROOT, file)}:${index + 1}`;
        const locations = keys.get(key) ?? [];
        locations.push(location);
        keys.set(key, locations);
      }
    });
  }
  return keys;
}

const esFlat = flatten(es as LocaleTree);
const enFlat = flatten(en as LocaleTree);
const sourceFiles = collectSourceFiles(SRC_ROOT);
const staticKeys = collectStaticKeys(sourceFiles);
const purchaseOrderFiles = sourceFiles.filter((file) =>
  file.includes(`${path.sep}features${path.sep}purchase-orders${path.sep}`),
);
const purchaseOrderKeys = collectStaticKeys(purchaseOrderFiles);

describe('frontend locale keys', () => {
  it('translates common.upload in Spanish and English', () => {
    expect(translate('common.upload', 'es')).toBe('Subir');
    expect(translate('common.upload', 'en')).toBe('Upload');
  });

  it('keeps Spanish and English locale dictionaries in key parity', () => {
    expect(Object.keys(esFlat).sort()).toEqual(Object.keys(enFlat).sort());
  });

  it('defines every static purchase-orders t/tp key in both locales', () => {
    const missing = [...purchaseOrderKeys.entries()]
      .filter(([key]) => !(key in esFlat) || !(key in enFlat))
      .map(([key, locations]) => `${key} (${locations.join(', ')})`);

    expect(missing).toEqual([]);
  });

  it('defines every static frontend t/tp key in both locales', () => {
    const missing = [...staticKeys.entries()]
      .filter(([key]) => !(key in esFlat) || !(key in enFlat))
      .map(([key, locations]) => `${key} (${locations.join(', ')})`);

    expect(missing).toEqual([]);
  });
});
