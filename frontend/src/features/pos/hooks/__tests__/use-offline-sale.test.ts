import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useOfflineSale } from '../use-offline-sale';
import { PaymentMethod } from '../../models/pos.model';

const { mockSalesAdd, mockStockGet, mockStockUpdate, mockMetaGet, mockMetaPut, mockEnqueue } =
  vi.hoisted(() => ({
    mockSalesAdd: vi.fn(),
    mockStockGet: vi.fn(),
    mockStockUpdate: vi.fn(),
    mockMetaGet: vi.fn(),
    mockMetaPut: vi.fn(),
    mockEnqueue: vi.fn(),
  }));

vi.mock('@/lib/sync/db', () => ({
  localDb: {
    sales: { add: mockSalesAdd },
    stockCache: { get: mockStockGet, update: mockStockUpdate },
    syncMetadata: { get: mockMetaGet, put: mockMetaPut },
  },
}));

vi.mock('@/lib/sync/sync-queue', () => ({
  syncQueue: { enqueue: mockEnqueue },
}));

describe('useOfflineSale', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockMetaGet.mockResolvedValue({ key: 'saleCounter', value: '3' });
    mockStockGet.mockResolvedValue({ productId: 'p1', quantity: 10 });
    vi.stubGlobal('crypto', {
      randomUUID: () => 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
    });
  });

  it('queues a stable clientMutationId and a local receipt code', async () => {
    const { result } = renderHook(() => useOfflineSale());
    const code = await result.current.createSale(
      [
        {
          productId: 'p1',
          name: 'Item',
          quantity: 1,
          unitPrice: 10,
          unitPriceUsd: 1,
          subtotal: 10,
          subtotalUsd: 1,
        },
      ],
      10,
      1,
      10,
      PaymentMethod.Cash,
    );

    expect(code).toBe('L-00004');
    expect(mockSalesAdd).toHaveBeenCalledWith(
      expect.objectContaining({
        localId: 'L-00004',
        clientMutationId: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
      }),
    );
    expect(mockEnqueue).toHaveBeenCalledWith(
      expect.objectContaining({
        recordId: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
        data: expect.objectContaining({
          clientMutationId: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
          code: 'L-00004',
        }),
      }),
    );
  });

  it('preserves Cashea reference and meta on queued payment lines', async () => {
    const { result } = renderHook(() => useOfflineSale());
    await result.current.createSale(
      [
        {
          productId: 'p1',
          name: 'Item',
          quantity: 1,
          unitPrice: 10,
          unitPriceUsd: 1,
          subtotal: 10,
          subtotalUsd: 1,
        },
      ],
      10,
      1,
      10,
      PaymentMethod.Mixed,
      undefined,
      undefined,
      undefined,
      undefined,
      'session-1',
      [
        { method: PaymentMethod.Cash, amount: 6, currency: 'VES' },
        {
          method: PaymentMethod.Cashea,
          amount: 4,
          currency: 'VES',
          reference: 'CSH-1001',
          meta: { casheaLevel: 1, downPaymentPercent: 60, casheaLine: 'principal' },
        },
      ],
    );

    expect(mockEnqueue).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          payments: [
            { method: PaymentMethod.Cash, amount: 6, currency: 'VES' },
            {
              method: PaymentMethod.Cashea,
              amount: 4,
              currency: 'VES',
              reference: 'CSH-1001',
              meta: { casheaLevel: 1, downPaymentPercent: 60, casheaLine: 'principal' },
            },
          ],
        }),
      }),
    );
  });
});
