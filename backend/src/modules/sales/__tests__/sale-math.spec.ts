import { CreateSaleDto } from '../dto/create-sale.dto';
import {
  assertClientSaleMath,
  recalculateSaleMath,
  type ProductTaxSnapshot,
} from '../sale-math';

const productId = '00000000-0000-0000-0000-000000000099';

function products(
  overrides: Partial<ProductTaxSnapshot> = {},
): Map<string, ProductTaxSnapshot> {
  return new Map([
    [
      productId,
      {
        id: productId,
        baseCost: 5,
        taxName: 'IVA',
        taxPercentage: 16,
        ...overrides,
      },
    ],
  ]);
}

function dto(overrides: Partial<CreateSaleDto> = {}): CreateSaleDto {
  return {
    code: 'FAC-001',
    date: '2026-12-22',
    amount: 100,
    amountUsd: 2,
    exchangeRate: 50,
    paymentMethod: 1,
    status: 1,
    totalTax: 16,
    totalTaxUsd: 0.32,
    items: [
      {
        productId,
        quantity: 1,
        unitPrice: 100,
        unitPriceUsd: 2,
        subtotal: 100,
        subtotalUsd: 2,
        taxPercentage: 16,
        taxAmount: 16,
        taxAmountUsd: 0.32,
      },
    ],
    ...overrides,
  } as CreateSaleDto;
}

describe('sale math', () => {
  it('C1/C10: 1 × Bs 100 + 16% persiste IVA de línea 16 y total 116', () => {
    const computed = recalculateSaleMath(dto(), products());
    expect(computed.items[0].taxAmount).toBe(16);
    expect(computed.items[0].taxAmountUsd).toBe(0.32);
    expect(computed.amount).toBe(100);
    expect(computed.totalTax).toBe(16);
    expect(computed.netDue).toBe(116);
    expect(computed.items[0].unitCostUsd).toBe(5);
  });

  it('C10: rechaza subtotal 1.00 para qty 2 × 100', () => {
    const tampered = dto({
      amount: 1,
      totalTax: 0.16,
      items: [
        {
          productId,
          quantity: 2,
          unitPrice: 100,
          unitPriceUsd: 2,
          subtotal: 1,
          subtotalUsd: 4,
          taxPercentage: 16,
          taxAmount: 0.16,
        },
      ],
    });
    const computed = recalculateSaleMath(tampered, products());
    expect(computed.amount).toBe(200);
    expect(() => assertClientSaleMath(tampered, computed)).toThrow();
    try {
      assertClientSaleMath(tampered, computed);
    } catch (error) {
      expect(error).toMatchObject({ errorCode: 'SALE_007' });
    }
  });

  it('C10: acepta un payload POS legítimo dentro de 0.01', () => {
    const sale = dto({
      payments: [{ method: 1, amount: 116, currency: 'VED' }],
    });
    const computed = recalculateSaleMath(sale, products());
    expect(() => assertClientSaleMath(sale, computed)).not.toThrow();
  });

  it('treats a Cashea financed line as covered at checkout', () => {
    const sale = dto({
      paymentMethod: 5,
      payments: [
        { method: 1, amount: 69.6, currency: 'VES' },
        { method: 7, amount: 46.4, currency: 'VES', reference: 'CSH-1001' },
      ],
    });
    const computed = recalculateSaleMath(sale, products());
    expect(() => assertClientSaleMath(sale, computed)).not.toThrow();
  });
});
