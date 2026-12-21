import { buildPrismaDatasourceUrl } from '../database-url';

describe('buildPrismaDatasourceUrl', () => {
  test('adds connection_limit to a local URL without query params', () => {
    const url = buildPrismaDatasourceUrl(
      'postgresql://cuadra:cuadra_dev@localhost:5432/cuadra_dev',
      '5',
    );
    const parsed = new URL(url);
    expect(parsed.searchParams.get('connection_limit')).toBe('5');
    expect(parsed.searchParams.has('pgbouncer')).toBe(false);
  });

  test('preserves Neon pooled query params and enables pgbouncer', () => {
    const neonPooled =
      'postgresql://user:p%40ss@ep-cool-lab-123456-pooler.us-east-2.aws.neon.tech/neondb?sslmode=require&channel_binding=require';
    const url = buildPrismaDatasourceUrl(neonPooled, '5');
    const parsed = new URL(url);

    expect(parsed.hostname).toBe(
      'ep-cool-lab-123456-pooler.us-east-2.aws.neon.tech',
    );
    expect(parsed.password).toBe('p%40ss');
    expect(parsed.searchParams.get('sslmode')).toBe('require');
    expect(parsed.searchParams.get('channel_binding')).toBe('require');
    expect(parsed.searchParams.get('pgbouncer')).toBe('true');
    expect(parsed.searchParams.get('connection_limit')).toBe('5');
  });

  test('does not duplicate connection_limit or overwrite an explicit pgbouncer flag', () => {
    const url = buildPrismaDatasourceUrl(
      'postgresql://user:secret@ep-cool-lab-123456-pooler.us-east-2.aws.neon.tech/neondb?sslmode=require&pgbouncer=true&connection_limit=3',
      undefined,
    );
    const parsed = new URL(url);
    expect(parsed.searchParams.getAll('connection_limit')).toEqual(['3']);
    expect(parsed.searchParams.getAll('pgbouncer')).toEqual(['true']);
    expect(parsed.searchParams.get('sslmode')).toBe('require');
  });

  test('does not treat a question mark in the password as the query separator', () => {
    const url = buildPrismaDatasourceUrl(
      'postgresql://user:p%3Fss@localhost:5432/cuadra_dev',
      '7',
    );
    const parsed = new URL(url);
    expect(decodeURIComponent(parsed.password)).toBe('p?ss');
    expect(parsed.searchParams.get('connection_limit')).toBe('7');
    expect(parsed.pathname).toBe('/cuadra_dev');
  });

  test('returns an empty string when DATABASE_URL is missing', () => {
    expect(buildPrismaDatasourceUrl('', '5')).toBe('');
    expect(buildPrismaDatasourceUrl(undefined, '5')).toBe('');
  });
});
