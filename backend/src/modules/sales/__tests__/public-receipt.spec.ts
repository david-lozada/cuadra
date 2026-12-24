import { HttpStatus } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { PublicReceiptsService } from '../public-receipts.service';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { ContextService } from '../../tenant/context.service';
import {
  generatePublicReceiptToken,
  isPublicReceiptToken,
  toPublicReceipt,
} from '../public-receipt';

describe('public receipt helpers', () => {
  it('generates a URL-safe unique token', () => {
    const a = generatePublicReceiptToken();
    const b = generatePublicReceiptToken();
    expect(a).not.toBe(b);
    expect(isPublicReceiptToken(a)).toBe(true);
    expect(a).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(a.length).toBeGreaterThanOrEqual(22);
  });

  it('rejects tokens that are too short or contain unsafe characters', () => {
    expect(isPublicReceiptToken('short')).toBe(false);
    expect(isPublicReceiptToken('../etc/passwd-token-value')).toBe(false);
    expect(isPublicReceiptToken('abc def ghi jkl mno pqr stu')).toBe(false);
  });

  it('maps only customer-facing receipt fields', () => {
    const receipt = toPublicReceipt({
      code: '00042',
      date: new Date('2026-12-20T15:00:00.000Z'),
      amount: 100,
      amountUsd: 2,
      totalTax: 16,
      totalTaxUsd: 0.32,
      withholdingAmount: 0,
      withholdingAmountUsd: 0,
      exchangeRate: 50,
      status: 'ISSUED',
      organization: {
        name: 'Org Interna',
        fiscalName: 'Bodega Cuadra',
        taxId: 'J-12345678-9',
      },
      company: { name: 'Bodega Centro', taxId: 'J-00011122-3' },
      customer: {
        firstName: 'Ana',
        lastName: 'Pérez',
        phoneNumber: '04141234567',
        email: 'ana@example.com',
        address: 'Calle secreta',
      },
      details: [
        {
          quantity: 2,
          unitPrice: 50,
          unitPriceUsd: 1,
          subtotal: 100,
          subtotalUsd: 2,
          unitCostUsd: 0.4,
          observation: 'nota interna',
          product: { name: 'Harina PAN', baseCost: 0.3, margin: 25 },
        },
      ],
      payments: [
        {
          method: 1,
          amount: 116,
          currency: 'VES',
          reference: 'interno',
          meta: { secret: true },
        },
      ],
    });

    expect(receipt).toEqual({
      storeName: 'Bodega Centro',
      taxId: 'J-00011122-3',
      saleCode: '00042',
      date: '2026-12-20T15:00:00.000Z',
      customerName: 'Ana Pérez',
      items: [
        {
          name: 'Harina PAN',
          quantity: 2,
          unitPrice: 50,
          unitPriceUsd: 1,
          subtotal: 100,
          subtotalUsd: 2,
        },
      ],
      subtotal: 100,
      subtotalUsd: 2,
      tax: 16,
      taxUsd: 0.32,
      withholding: 0,
      withholdingUsd: 0,
      total: 116,
      totalUsd: 2.32,
      exchangeRate: 50,
      payments: [{ method: 1, amount: 116, currency: 'VES' }],
    });

    const serialized = JSON.stringify(receipt);
    expect(serialized).not.toContain('unitCostUsd');
    expect(serialized).not.toContain('baseCost');
    expect(serialized).not.toContain('margin');
    expect(serialized).not.toContain('04141234567');
    expect(serialized).not.toContain('ana@example.com');
    expect(serialized).not.toContain('Calle secreta');
    expect(serialized).not.toContain('nota interna');
    expect(serialized).not.toContain('organizationId');
  });
});

describe('PublicReceiptsService', () => {
  let service: PublicReceiptsService;
  const mockOrgId = 'ffffffff-ffff-ffff-ffff-ffffffffffff';
  const saleId = '00000000-0000-0000-0000-000000000001';

  const mockPrisma = {
    sale: {
      findFirst: jest.fn(),
      update: jest.fn(),
    },
  };

  const mockContext = {
    getCurrent: () => ({ organizationId: mockOrgId }),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PublicReceiptsService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: ContextService, useValue: mockContext },
      ],
    }).compile();
    service = module.get(PublicReceiptsService);
    jest.clearAllMocks();
  });

  it('reuses an existing publicToken on share', async () => {
    mockPrisma.sale.findFirst.mockResolvedValue({
      id: saleId,
      status: 'ISSUED',
      publicToken: 'existingTokenValue1234567890ab',
    });

    const result = await service.ensureShareToken(saleId);

    expect(result.publicToken).toBe('existingTokenValue1234567890ab');
    expect(mockPrisma.sale.update).not.toHaveBeenCalled();
  });

  it('lazily generates a publicToken on first share', async () => {
    mockPrisma.sale.findFirst.mockResolvedValue({
      id: saleId,
      status: 'ISSUED',
      publicToken: null,
    });
    mockPrisma.sale.update.mockImplementation(async ({ data }) => ({
      publicToken: data.publicToken,
    }));

    const result = await service.ensureShareToken(saleId);

    expect(isPublicReceiptToken(result.publicToken)).toBe(true);
    expect(mockPrisma.sale.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: saleId },
        data: { publicToken: result.publicToken },
      }),
    );
  });

  it('throws SALE_002 when sharing a missing sale', async () => {
    mockPrisma.sale.findFirst.mockResolvedValue(null);
    await expect(service.ensureShareToken(saleId)).rejects.toMatchObject({
      errorCode: 'SALE_002',
      status: HttpStatus.NOT_FOUND,
    });
  });

  it('returns 404 for an unknown public token', async () => {
    mockPrisma.sale.findFirst.mockResolvedValue(null);
    await expect(
      service.getPublicReceipt('missingTokenValue1234567890abcd'),
    ).rejects.toMatchObject({
      errorCode: 'SALE_002',
      status: HttpStatus.NOT_FOUND,
    });
  });

  it('does not leak cost or margin on GET public receipt', async () => {
    mockPrisma.sale.findFirst.mockResolvedValue({
      code: '00042',
      date: new Date('2026-12-20T15:00:00.000Z'),
      amount: 100,
      amountUsd: 2,
      totalTax: 16,
      totalTaxUsd: 0.32,
      withholdingAmount: 0,
      withholdingAmountUsd: 0,
      exchangeRate: 50,
      status: 'ISSUED',
      deletedAt: null,
      organizationId: mockOrgId,
      organization: { name: 'Org', fiscalName: null, taxId: 'J-1' },
      company: null,
      customer: { firstName: 'Ana', lastName: 'Pérez', phoneNumber: '0414' },
      details: [
        {
          quantity: 1,
          unitPrice: 100,
          unitPriceUsd: 2,
          subtotal: 100,
          subtotalUsd: 2,
          unitCostUsd: 0.5,
          product: { name: 'Café', baseCost: 0.4, margin: 30 },
        },
      ],
      payments: [{ method: 2, amount: 116, currency: 'VES' }],
    });

    const receipt = await service.getPublicReceipt(
      'validPublicTokenValue1234567890',
    );
    const serialized = JSON.stringify(receipt);
    expect(receipt.storeName).toBe('Org');
    expect(receipt.items[0].name).toBe('Café');
    expect(serialized).not.toContain('unitCostUsd');
    expect(serialized).not.toContain('baseCost');
    expect(serialized).not.toContain('margin');
    expect(serialized).not.toContain(mockOrgId);
    expect(serialized).not.toContain('0414');
  });
});
