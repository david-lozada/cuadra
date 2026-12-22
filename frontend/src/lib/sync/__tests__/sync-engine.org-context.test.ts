import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import apiClient from '@/lib/api/api-client';
import { syncQueue } from '../sync-queue';
import { SyncEngine } from '../sync-engine';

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

vi.mock('../db', () => {
  const localTable = () => ({
    put: vi.fn().mockResolvedValue(undefined),
    get: vi.fn().mockResolvedValue(undefined),
    clear: vi.fn().mockResolvedValue(undefined),
    filter: vi.fn(() => ({ delete: vi.fn().mockResolvedValue(undefined) })),
    where: vi.fn(() => ({
      equals: vi.fn(() => ({ delete: vi.fn().mockResolvedValue(undefined) })),
    })),
  });
  return {
    localDb: {
      products: localTable(),
      customers: localTable(),
      suppliers: localTable(),
      companies: localTable(),
      taxes: localTable(),
      brands: localTable(),
      categories: localTable(),
      cashRegisters: localTable(),
      exchangeRates: localTable(),
      exchangeRateDays: localTable(),
      sales: {
        ...localTable(),
        filter: vi.fn(() => ({
          first: vi.fn().mockResolvedValue(undefined),
          delete: vi.fn().mockResolvedValue(undefined),
        })),
        update: vi.fn().mockResolvedValue(undefined),
      },
      syncQueue: localTable(),
      stockCache: localTable(),
      parkedOrders: localTable(),
      syncMetadata: {
        get: vi.fn().mockResolvedValue(undefined),
        put: vi.fn().mockResolvedValue(undefined),
        clear: vi.fn().mockResolvedValue(undefined),
      },
    },
  };
});

const emptyPull = {
  data: {
    data: {
      products: [],
      customers: [],
      exchangeRates: [],
      exchangeRateDays: [],
      suppliers: [],
      companies: [],
      taxes: [],
      brands: [],
      categories: [],
      cashRegisters: [],
      hasMore: false,
      cursor: { lastPullAt: '2026-01-01T00:00:00.000Z' },
    },
  },
};

function unsignedToken(payload: Record<string, unknown>): string {
  const body = btoa(JSON.stringify(payload))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  return `eyJhbGciOiJub25lIn0.${body}.sig`;
}

describe('SyncEngine organization guard', () => {
  let engine: SyncEngine;

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    vi.clearAllMocks();
    vi.mocked(apiClient.get).mockResolvedValue(emptyPull);
    vi.mocked(apiClient.post).mockResolvedValue({
      data: { data: { accepted: [], conflicts: [], errors: [] } },
    });
    vi.mocked(syncQueue.getPending).mockResolvedValue([]);
    engine = new SyncEngine();
  });

  afterEach(() => {
    engine.stop();
    vi.useRealTimers();
  });

  it('does not call GET /sync/pull when the access token has no orgId', async () => {
    localStorage.setItem(
      'accessToken',
      unsignedToken({ sub: 'user-1', role: 'admin' }),
    );
    localStorage.setItem('currentOrgId', 'stale-org');

    await engine.pull();

    expect(apiClient.get).not.toHaveBeenCalled();
  });

  it('does not call GET /sync/pull from start() while orgId is absent', async () => {
    vi.useFakeTimers();
    localStorage.setItem(
      'accessToken',
      unsignedToken({ sub: 'user-1', role: 'employee' }),
    );

    engine.start();
    await vi.advanceTimersByTimeAsync(3000);

    expect(apiClient.get).not.toHaveBeenCalled();
  });

  it('does not call POST /sync/push when orgId is absent even with a queued sale', async () => {
    localStorage.setItem('accessToken', unsignedToken({ sub: 'user-1' }));
    vi.mocked(syncQueue.getPending).mockResolvedValue([
      {
        id: 1,
        operation: 'create',
        table: 'sales',
        data: { items: [] },
        localTimestamp: '2026-01-01T00:00:00.000Z',
        retryCount: 0,
        status: 'pending',
      },
    ]);

    await engine.push();

    expect(apiClient.post).not.toHaveBeenCalled();
  });

  it('calls GET /sync/pull once the access token includes orgId', async () => {
    localStorage.setItem(
      'accessToken',
      unsignedToken({ sub: 'user-1', orgId: 'org-1', orgRole: 'manager' }),
    );
    localStorage.setItem('currentOrgId', 'org-1');

    await engine.pull();

    expect(apiClient.get).toHaveBeenCalledWith('/sync/pull', {
      params: undefined,
    });
  });

  it('calls GET /sync/pull from start() after an organization is selected', async () => {
    vi.useFakeTimers();
    localStorage.setItem(
      'accessToken',
      unsignedToken({ sub: 'user-1', orgId: 'org-1', orgRole: 'manager' }),
    );

    engine.start();
    await vi.advanceTimersByTimeAsync(2500);

    expect(apiClient.get).toHaveBeenCalledWith('/sync/pull', {
      params: undefined,
    });
  });
});
