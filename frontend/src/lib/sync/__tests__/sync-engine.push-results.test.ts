import { beforeEach, describe, expect, it, vi } from 'vitest';
import apiClient from '@/lib/api/api-client';
import { syncQueue } from '../sync-queue';
import { SyncEngine } from '../sync-engine';
import { localDb } from '../db';

vi.mock('@/lib/api/api-client', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

vi.mock('../network-status', () => ({
  networkStatus: {
    isOnline: true,
    start: vi.fn(),
    stop: vi.fn(),
    setOnline: vi.fn(),
    onStatusChange: vi.fn(() => () => undefined),
  },
}));

vi.mock('../sync-queue', () => ({
  syncQueue: {
    getPending: vi.fn().mockResolvedValue([]),
    hasPendingSync: false,
    count: vi.fn().mockResolvedValue(0),
    markComplete: vi.fn(),
    markFailed: vi.fn(),
    incrementRetry: vi.fn(),
  },
  MAX_PUSH_RETRIES: 5,
  getBackoffDelay: () => 1000,
}));

vi.mock('../db', () => ({
  localDb: {
    sales: {
      filter: vi.fn(() => ({
        first: vi.fn().mockResolvedValue(undefined),
      })),
      update: vi.fn().mockResolvedValue(undefined),
    },
  },
}));

function unsignedToken(payload: Record<string, unknown>): string {
  const body = btoa(JSON.stringify(payload))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  return `eyJhbGciOiJub25lIn0.${body}.sig`;
}

describe('SyncEngine push results', () => {
  let engine: SyncEngine;

  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    localStorage.setItem(
      'accessToken',
      unsignedToken({ sub: 'user-1', orgId: 'org-1' }),
    );
    engine = new SyncEngine();
  });

  it('marks only the successful mutation done when a batch fails halfway', async () => {
    vi.mocked(syncQueue.getPending).mockResolvedValue([
      {
        id: 1,
        operation: 'create',
        table: 'sales',
        recordId: '11111111-1111-1111-1111-111111111111',
        data: { clientMutationId: '11111111-1111-1111-1111-111111111111' },
        localTimestamp: '2026-01-01T00:00:00.000Z',
        retryCount: 0,
        status: 'pending',
      },
      {
        id: 2,
        operation: 'create',
        table: 'sales',
        recordId: '22222222-2222-2222-2222-222222222222',
        data: { clientMutationId: '22222222-2222-2222-2222-222222222222' },
        localTimestamp: '2026-01-01T00:00:01.000Z',
        retryCount: 0,
        status: 'pending',
      },
    ]);
    vi.mocked(apiClient.post).mockResolvedValue({
      data: {
        data: {
          accepted: ['sale-2'],
          conflicts: [],
          errors: [
            {
              localTimestamp: '2026-01-01T00:00:00.000Z',
              clientMutationId: '11111111-1111-1111-1111-111111111111',
              error: 'mutation-1-failed',
            },
          ],
          results: [
            {
              clientMutationId: '11111111-1111-1111-1111-111111111111',
              localTimestamp: '2026-01-01T00:00:00.000Z',
              status: 'error',
              error: 'mutation-1-failed',
            },
            {
              clientMutationId: '22222222-2222-2222-2222-222222222222',
              localTimestamp: '2026-01-01T00:00:01.000Z',
              status: 'accepted',
              saleId: 'sale-2',
              code: '00009',
            },
          ],
        },
      },
    });
    vi.mocked(localDb.sales.filter).mockReturnValue({
      first: vi.fn().mockResolvedValue({
        id: 9,
        localId: 'L-00002',
        clientMutationId: '22222222-2222-2222-2222-222222222222',
        data: { code: 'L-00002' },
        createdAt: '2026-01-01T00:00:01.000Z',
      }),
    } as never);

    await engine.push();

    expect(syncQueue.markFailed).toHaveBeenCalledWith(1);
    expect(syncQueue.markComplete).toHaveBeenCalledWith(2);
    expect(syncQueue.markComplete).not.toHaveBeenCalledWith(1);
    expect(syncQueue.markFailed).not.toHaveBeenCalledWith(2);
    expect(localDb.sales.update).toHaveBeenCalledWith(
      9,
      expect.objectContaining({
        localId: 'sale-2',
        data: expect.objectContaining({ code: '00009' }),
      }),
    );
  });
});
