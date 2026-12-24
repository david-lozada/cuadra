import {
  applyFiscalBookDefaults,
  igtfOnForeignAmount,
  mapIgtfPaymentRow,
  mapPurchasesBookRow,
  mapSalesBookRow,
  recordedControlNumber,
  recordedSalesWithholding,
  splitPurchaseTax,
  splitSaleTax,
} from './fiscal-books';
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
      } else {
        captured = flattenSql(strings, values);
      }
      return Promise.resolve([]);
    },
  };
  await definition.query(
    'ffffffff-ffff-ffff-ffff-ffffffffffff',
    params,
    prisma as unknown as Parameters<typeof definition.query>[2],
  );
  return captured;
}

describe('fiscal book tax math', () => {
  it('separa ventas gravadas y exentas y calcula IVA 16%', () => {
    const split = splitSaleTax({
      exemptBs: 50,
      taxableBaseBs: 100,
      ivaBs: 16,
      ivaRate: 16,
    });
    expect(split).toEqual({
      exemptBs: 50,
      taxableBaseBs: 100,
      ivaBs: 16,
      ivaRate: 16,
    });
  });

  it('trata una venta sin IVA como exenta', () => {
    expect(
      splitSaleTax({
        exemptBs: 0,
        taxableBaseBs: 0,
        ivaBs: 0,
        amountBs: 80,
      }),
    ).toEqual({
      exemptBs: 80,
      taxableBaseBs: 0,
      ivaBs: 0,
      ivaRate: 0,
    });
  });

  it('aplica retención de IVA 75% y 100% cuando no hay monto grabado', () => {
    expect(
      recordedSalesWithholding({ ivaBs: 16, withholdingPercentage: 75 }),
    ).toBe(12);
    expect(
      recordedSalesWithholding({ ivaBs: 16, withholdingPercentage: 100 }),
    ).toBe(16);
    expect(
      recordedSalesWithholding({
        ivaBs: 16,
        withholdingPercentage: 75,
        withholdingAmount: 11.5,
      }),
    ).toBe(11.5);
  });

  it('calcula crédito fiscal y compras exentas', () => {
    expect(
      splitPurchaseTax({
        amountBs: 116,
        amountUsd: 2.9,
        baseAmountBs: 100,
        ivaAmountBs: 16,
      }),
    ).toEqual({
      totalBs: 116,
      totalUsd: 2.9,
      exemptBs: 0,
      taxableBaseBs: 100,
      ivaBs: 16,
      ivaRate: 16,
    });
    expect(
      splitPurchaseTax({
        amountBs: 40,
        amountUsd: 1,
        baseAmountBs: 0,
        ivaAmountBs: 0,
      }).exemptBs,
    ).toBe(40);
  });

  it('aplica IGTF 3% solo sobre divisas y 0% sobre bolívares', () => {
    expect(igtfOnForeignAmount(100)).toBe(3);
    const usd = mapIgtfPaymentRow({
      date: '2026-12-10',
      document_number: 'V-1',
      payment_method: 1,
      currency: 'USD',
      amount: 50,
      exchange_rate: 40,
    });
    const ves = mapIgtfPaymentRow({
      date: '2026-12-10',
      document_number: 'V-2',
      payment_method: 2,
      currency: 'VES',
      amount: 2000,
      exchange_rate: 40,
    });
    expect(usd.igtf_usd).toBe(1.5);
    expect(usd.igtf_bs).toBe(60);
    expect(usd.igtf_base_usd).toBe(50);
    expect(ves.igtf_usd).toBe(0);
    expect(ves.igtf_bs).toBe(0);
    expect(ves.foreign_currency).toBe(false);
  });

  it('nunca inventa un número de control', () => {
    expect(recordedControlNumber('')).toBe('—');
    expect(recordedControlNumber(null)).toBe('—');
    expect(recordedControlNumber('00-123')).toBe('00-123');
    expect(
      mapSalesBookRow({
        document_number: 'V-9',
        control_number: '',
        amount_bs: 100,
        iva_bs: 16,
        taxable_base_bs: 100,
        iva_rate: 16,
      }).control_number,
    ).toBe('—');
  });

  it('arma la fila del libro de ventas con retención e IGTF', () => {
    const row = mapSalesBookRow({
      date: '2026-12-04',
      document_number: 'V-10',
      customer_rif: 'J-123',
      customer_name: 'Cliente Uno',
      amount_bs: 100,
      amount_usd: 2.5,
      iva_bs: 16,
      iva_usd: 0.4,
      taxable_base_bs: 100,
      exempt_bs: 0,
      iva_rate: 16,
      withholding_percentage: 75,
      withholding_amount: 0,
      exchange_rate: 40,
      igtf_base_usd: 2.9,
    });
    expect(row.transaction_type).toBe('01-Reg');
    expect(row.total_bs).toBe(116);
    expect(row.iva_withheld_bs).toBe(12);
    expect(row.igtf_usd).toBe(0.09);
    expect(row.igtf_bs).toBe(3.6);
  });

  it('arma la fila del libro de compras con IVA retenido', () => {
    const row = mapPurchasesBookRow({
      invoice_number: 'F-1',
      control_number: '00-99',
      supplier_rif: 'J-9',
      supplier_name: 'Proveedor',
      amount_bs: 116,
      amount_usd: 2.9,
      base_amount_bs: 100,
      iva_amount_bs: 16,
      iva_withheld_bs: 12,
    });
    expect(row.control_number).toBe('00-99');
    expect(row.iva_credit_bs).toBe(16);
    expect(row.iva_withheld_bs).toBe(12);
  });
});

describe('fiscal book defaults', () => {
  it('usa el mes actual en Caracas y la empresa activa', () => {
    const params = applyFiscalBookDefaults(
      'fiscal_sales_book',
      {},
      '00000000-0000-0000-0000-000000000030',
      new Date('2026-12-24T15:00:00.000Z'),
    );
    expect(params.dateFrom).toBe('2026-12-01');
    expect(params.dateTo).toBe('2026-12-31');
    expect(params.companyId).toBe('00000000-0000-0000-0000-000000000030');
  });
});

describe('fiscal_sales_book SQL', () => {
  it('está registrado como plantilla fiscal', () => {
    const definition = reportRegistry.find(
      (entry) => entry.type === 'fiscal_sales_book',
    );
    expect(definition?.category).toBe('fiscal');
  });

  it('incluye solo ventas emitidas de la organización y excluye anuladas', async () => {
    const text = await queryText('fiscal_sales_book');
    expect(text).toContain('s.organization_id =');
    expect(text).toContain("s.status = 'ISSUED'");
    expect(text).not.toContain('ANNULLED');
    expect(text).not.toContain('DRAFT');
    expect(text).toContain('ORDER BY s.date ASC');
  });

  it('aísla por empresa activa cuando hay companyId', async () => {
    const text = await queryText('fiscal_sales_book', {
      companyId: '00000000-0000-0000-0000-000000000030',
    });
    expect(text).toContain('s.company_id =');
  });
});

describe('fiscal_purchases_book SQL', () => {
  it('lee pedidos de compra y cuentas por pagar, sin anulados ni borradores', async () => {
    const text = await queryText('fiscal_purchases_book');
    expect(text).toContain('FROM purchase_orders po');
    expect(text).toContain('accounts_payable');
    expect(text).toContain("po.status IN ('ISSUED', 'RECEIVED')");
    expect(text).toContain('po.organization_id =');
    expect(text).not.toContain('ANNULLED');
    expect(text).toContain("w.type = 'IVA'");
  });

  it('aísla por empresa a través del stock recibido', async () => {
    const text = await queryText('fiscal_purchases_book', {
      companyId: '00000000-0000-0000-0000-000000000030',
    });
    expect(text).toContain('st.company_id =');
  });
});

describe('fiscal_igtf_summary SQL', () => {
  it('resume pagos de ventas emitidas y omite crédito', async () => {
    const text = await queryText('fiscal_igtf_summary');
    expect(text).toContain('FROM sale_payments sp');
    expect(text).toContain("s.status = 'ISSUED'");
    expect(text).toContain('sp.method <> 6');
    expect(text).toContain('s.organization_id =');
    expect(text).toContain('sp.organization_id =');
    expect(text).toContain('rate_bcv_usd');
  });

  it('aísla por empresa activa', async () => {
    const text = await queryText('fiscal_igtf_summary', {
      companyId: '00000000-0000-0000-0000-000000000030',
    });
    expect(text).toContain('s.company_id =');
  });
});
