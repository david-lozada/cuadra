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

async function queryText(
  type: string,
  params: Record<string, unknown> = {},
): Promise<string> {
  const definition = reportRegistry.find((entry) => entry.type === type);
  if (!definition) throw new Error(`missing report ${type}`);
  let captured = '';
  const prisma = {
    $queryRaw: (
      strings: TemplateStringsArray | { strings: string[]; values: unknown[] },
      ...values: unknown[]
    ) => {
      if (strings && typeof strings === 'object' && 'strings' in strings) {
        captured = flattenSql(strings.strings, strings.values);
        return Promise.resolve([]);
      }
      captured = flattenSql(strings, values);
      return captured;
    },
  };
  const text = await definition.query(
    'ffffffff-ffff-ffff-ffff-ffffffffffff',
    params,
    prisma as unknown as Parameters<typeof definition.query>[2],
  );
  return captured || String(text);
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

describe('report calculation bounds', () => {
  it('C1: fiscal_iva suma tax_amount de línea y cae a total_tax si la línea es NULL', async () => {
    const text = await queryText('fiscal_iva');
    expect(text).toContain('SUM(sd.tax_amount) AS tax_amount');
    expect(text).not.toContain('COALESCE(SUM(sd.tax_amount), 0)');
    expect(text).toContain('COALESCE(lines.tax_amount, issued.total_tax)');
  });

  it('C4: sales_summary usa límites America/Caracas semiabiertos para dateTo=2026-12-22', async () => {
    const text = await queryText('sales_summary', {
      dateFrom: '2026-12-01',
      dateTo: '2026-12-22',
    });
    expect(text).toContain("AT TIME ZONE 'America/Caracas'");
    expect(text).toContain("INTERVAL '1 day'");
    expect(text).not.toContain('s.date <=');
  });
});

describe('purchases_by_batch', () => {
  it('está registrado como plantilla de inventario', () => {
    const definition = reportRegistry.find(
      (entry) => entry.type === 'purchases_by_batch',
    );
    expect(definition?.category).toBe('inventory');
    expect(definition?.parameters.map((field) => field.key)).toEqual([
      'dateFrom',
      'dateTo',
      'search',
      'supplierId',
      'companyId',
    ]);
  });

  it('agrupa compras por lote, filtra por organización y usa kardex de entradas', async () => {
    const text = await queryText('purchases_by_batch');
    expect(text).toContain('s.organization_id =');
    expect(text).toContain('b.organization_id =');
    expect(text).toContain('s.id_batch IS NOT NULL');
    expect(text).toContain('sd.type = 1');
    expect(text).toContain('invoice_number');
    expect(text).toContain('invoice_control_number');
    expect(text).toContain('pod.unit_price');
    expect(text).toContain('p.base_cost');
  });

  it('aplica rango de fechas, búsqueda, proveedor y empresa', async () => {
    const text = await queryText('purchases_by_batch', {
      dateFrom: '2026-12-01',
      dateTo: '2026-12-22',
      search: 'L-001',
      supplierId: '00000000-0000-0000-0000-000000000020',
      companyId: '00000000-0000-0000-0000-000000000030',
    });
    expect(text).toContain('b.invoice_date');
    expect(text).toContain("AT TIME ZONE 'America/Caracas'");
    expect(text).toContain('ILIKE');
    expect(text).toContain('b.supplier_id =');
    expect(text).toContain('s.company_id =');
  });
});

describe('fiscal_sales_withholding', () => {
  it('está registrado como plantilla fiscal junto a fiscal_withholding', () => {
    const types = reportRegistry.map((entry) => entry.type);
    const withholdingIndex = types.indexOf('fiscal_withholding');
    const salesWithholdingIndex = types.indexOf('fiscal_sales_withholding');
    const definition = reportRegistry.find(
      (entry) => entry.type === 'fiscal_sales_withholding',
    );

    expect(withholdingIndex).toBeGreaterThanOrEqual(0);
    expect(salesWithholdingIndex).toBe(withholdingIndex + 1);
    expect(definition?.category).toBe('fiscal');
    expect(definition?.name).toBe('reports.types.fiscalSalesWithholding');
    expect(definition?.description).toBe(
      'reports.types.fiscalSalesWithholdingDesc',
    );
    expect(definition?.parameters.map((field) => field.key)).toEqual([
      'dateFrom',
      'dateTo',
    ]);
  });

  it('lista ventas con retención de IVA del cliente y columnas de gestión', async () => {
    const text = await queryText('fiscal_sales_withholding');
    expect(text).toContain('FROM sales s');
    expect(text).toContain('LEFT JOIN customers c ON c.id = s.id_customer');
    expect(text).toContain('s.organization_id =');
    expect(text).toContain('s.deleted_at IS NULL');
    expect(text).toContain("s.status IN ('DRAFT', 'ISSUED')");
    expect(text).toContain('COALESCE(s.withholding_amount, 0) > 0');
    expect(text).toContain('COALESCE(s.withholding_percentage, 0) > 0');
    expect(text).toContain('s.id');
    expect(text).toContain("COALESCE(s.code, '')");
    expect(text).toContain('customer_name');
    expect(text).toContain('customer_rif');
    expect(text).toContain('c.id_card_number');
    expect(text).toContain('COALESCE(s.withholding_percentage, 0)');
    expect(text).toContain('COALESCE(s.amount, 0)');
    expect(text).toContain('COALESCE(s.total_tax, 0)');
    expect(text).toContain('COALESCE(s.withholding_amount, 0)');
    expect(text).toContain(
      'COALESCE(s.amount, 0) + COALESCE(s.total_tax, 0) - COALESCE(s.withholding_amount, 0)',
    );
    expect(text).toContain(
      "to_char(s.date AT TIME ZONE 'America/Caracas', 'YYYY-MM')",
    );
    expect(text).toContain("(s.date AT TIME ZONE 'America/Caracas')::date");
    expect(text).toContain('ORDER BY s.date DESC');
    expect(text).toContain('LIMIT 200');
  });

  it('registra los libros fiscales de ventas, compras e IGTF', () => {
    const types = reportRegistry.map((entry) => entry.type);
    expect(types).toEqual(
      expect.arrayContaining([
        'fiscal_sales_book',
        'fiscal_purchases_book',
        'fiscal_igtf_summary',
      ]),
    );
  });

  it('aplica el rango America/Caracas sobre s.date', async () => {
    const text = await queryText('fiscal_sales_withholding', {
      dateFrom: '2026-12-01',
      dateTo: '2026-12-22',
    });
    expect(text).toContain("AT TIME ZONE 'America/Caracas'");
    expect(text).toContain("INTERVAL '1 day'");
    expect(text).toContain('s.date');
  });
});
