import {
  JSON_BODY_LIMIT,
  resolveCorsOrigins,
  resolveTrustProxy,
} from './configure-app';

describe('resolveTrustProxy', () => {
  it('is disabled outside production when TRUST_PROXY is unset', () => {
    expect(resolveTrustProxy({ NODE_ENV: 'development' })).toBe(false);
    expect(resolveTrustProxy({ NODE_ENV: 'test' })).toBe(false);
  });

  it('trusts one hop on Render and in production so ThrottlerGuard sees the client IP', () => {
    expect(resolveTrustProxy({ NODE_ENV: 'production' })).toBe(1);
    expect(resolveTrustProxy({ RENDER: 'true' })).toBe(1);
  });

  it('honors TRUST_PROXY hop counts for Cloudflare in front of Render', () => {
    expect(
      resolveTrustProxy({ TRUST_PROXY: '2', NODE_ENV: 'production' }),
    ).toBe(2);
    expect(resolveTrustProxy({ TRUST_PROXY: 'true' })).toBe(true);
    expect(
      resolveTrustProxy({ TRUST_PROXY: 'false', NODE_ENV: 'production' }),
    ).toBe(false);
  });
});

describe('resolveCorsOrigins', () => {
  it('defaults to the local Next.js origin', () => {
    expect(resolveCorsOrigins(undefined)).toEqual(['http://localhost:3000']);
  });

  it('accepts a comma-separated FRONTEND_URL list for Pages + custom domains', () => {
    expect(
      resolveCorsOrigins(
        'https://cuadra.pages.dev, https://cuadra.app,https://www.cuadra.app',
      ),
    ).toEqual([
      'https://cuadra.pages.dev',
      'https://cuadra.app',
      'https://www.cuadra.app',
    ]);
  });
});

describe('JSON_BODY_LIMIT', () => {
  it('is a bounded 5mb limit so offline POS sync batches are not rejected at 100kb', () => {
    expect(JSON_BODY_LIMIT).toBe('5mb');
  });
});
