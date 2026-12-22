import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import {
  isDirectlyOpenableProofUrl,
  openAdminSubscriptionProof,
  openProof,
  resolveAdminSubscriptionProofUrl,
  resolveProofFetchUrl,
} from './proof';

describe('proof viewing helpers', () => {
  const originalOpen = window.open;

  beforeEach(() => {
    localStorage.setItem('accessToken', 'test-token');
    localStorage.setItem('currentOrgId', 'org-1');
    window.open = vi.fn();
    vi.stubGlobal('fetch', vi.fn());
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:proof');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
  });

  afterEach(() => {
    window.open = originalOpen;
    localStorage.clear();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('treats R2 public URLs as directly openable', () => {
    expect(isDirectlyOpenableProofUrl('https://proofs.example.com/123.jpg')).toBe(true);
    expect(isDirectlyOpenableProofUrl('/uploads/123.jpg')).toBe(false);
    expect(isDirectlyOpenableProofUrl('/api/uploads/123.jpg')).toBe(false);
    expect(
      isDirectlyOpenableProofUrl('http://localhost:4000/api/uploads/123.jpg'),
    ).toBe(false);
  });

  it('resolves legacy and API proof paths to the authenticated uploads endpoint', () => {
    expect(resolveProofFetchUrl('/uploads/123.jpg', 'http://localhost:4000/api')).toBe(
      'http://localhost:4000/api/uploads/123.jpg',
    );
    expect(resolveProofFetchUrl('/api/uploads/123.jpg', '/api')).toBe(
      '/api/uploads/123.jpg',
    );
  });

  it('opens public R2 URLs without fetching', async () => {
    await openProof('https://proofs.example.com/123.jpg');
    expect(fetch).not.toHaveBeenCalled();
    expect(window.open).toHaveBeenCalledWith(
      'https://proofs.example.com/123.jpg',
      '_blank',
      'noopener,noreferrer',
    );
  });

  it('fetches local proof links with the Authorization Bearer token', async () => {
    vi.mocked(fetch).mockResolvedValue({
      ok: true,
      blob: async () => new Blob(['proof'], { type: 'image/jpeg' }),
    } as Response);

    await openProof('/uploads/123.jpg');

    expect(fetch).toHaveBeenCalledWith(
      expect.stringContaining('/uploads/123.jpg'),
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: 'Bearer test-token',
          'x-organization-id': 'org-1',
        }),
      }),
    );
    expect(window.open).toHaveBeenCalledWith(
      'blob:proof',
      '_blank',
      'noopener,noreferrer',
    );
  });

  it('opens platform admin proofs through the subscription payment proof route', async () => {
    vi.mocked(fetch).mockResolvedValue({
      ok: true,
      blob: async () => new Blob(['proof'], { type: 'image/jpeg' }),
    } as Response);

    expect(
      resolveAdminSubscriptionProofUrl('pay-1', 'http://localhost:4000/api'),
    ).toBe('http://localhost:4000/api/subscription-payments/admin/pay-1/proof');

    await openAdminSubscriptionProof('pay-1');

    expect(fetch).toHaveBeenCalledWith(
      expect.stringContaining('/subscription-payments/admin/pay-1/proof'),
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: 'Bearer test-token',
        }),
      }),
    );
    expect(window.open).toHaveBeenCalledWith(
      'blob:proof',
      '_blank',
      'noopener,noreferrer',
    );
  });
});
