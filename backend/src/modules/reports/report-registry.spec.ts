import { reportRegistry } from './report-registry';

function flattenSql(strings: readonly string[], values: unknown[]): string {
  let text = '';
  strings.forEach((part, index) => {
    text += part;
    if (index < values.length) text += renderValue(values[index]);
  });
  return text.replace(/\s+/g, ' ');
}

function renderValue(value: unknown): string {
  if (
    value &&
    typeof value === 'object' &&
    'strings' in value &&
    'values' in value
  ) {
    const nested = value as { strings: string[]; values: unknown[] };
    return flattenSql(nested.strings, nested.values);
  }
  return '';
}

async function queryText(type: string): Promise<string> {
  const definition = reportRegistry.find((entry) => entry.type === type);
  if (!definition) throw new Error(`missing report ${type}`);
  const prisma = {
    $queryRaw: (strings: TemplateStringsArray, ...values: unknown[]) =>
      flattenSql(strings, values),
  };
  const text = await definition.query(
    'ffffffff-ffff-ffff-ffff-ffffffffffff',
    {},
    prisma as unknown as Parameters<typeof definition.query>[2],
  );
  return String(text);
}

describe('report sale status filters', () => {
  it('sales_summary cuenta borradores y emitidas, y excluye anuladas', async () => {
    const text = await queryText('sales_summary');
    expect(text).toContain("s.status IN ('DRAFT', 'ISSUED')");
    expect(text).not.toContain('ANNULLED');
  });

  it('sales_by_customer y sales_by_product usan el mismo criterio operativo', async () => {
    for (const type of ['sales_by_customer', 'sales_by_product']) {
      const text = await queryText(type);
      expect(text).toContain("s.status IN ('DRAFT', 'ISSUED')");
      expect(text).not.toContain('ANNULLED');
    }
  });

  it('fiscal_iva solo incluye ventas ISSUED', async () => {
    const text = await queryText('fiscal_iva');
    expect(text).toContain("s.status = 'ISSUED'");
    expect(text).not.toContain('DRAFT');
    expect(text).not.toContain('ANNULLED');
  });
});
