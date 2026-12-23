import { StreamableFile } from '@nestjs/common';
import { of, lastValueFrom } from 'rxjs';
import { TransformInterceptor } from './transform.interceptor';

describe('TransformInterceptor', () => {
  const i18n = { translate: (key: string) => key };
  const interceptor = new TransformInterceptor(i18n as never);

  function context(url = '/api/cash-registers/my-active-session') {
    return {
      switchToHttp: () => ({
        getRequest: () => ({ headers: {}, url }),
      }),
    } as never;
  }

  async function transform(body: unknown, url?: string) {
    return lastValueFrom(
      interceptor.intercept(context(url), { handle: () => of(body) }),
    );
  }

  it('does not wrap StreamableFile responses in the JSON envelope', async () => {
    const file = new StreamableFile(Buffer.from('proof-bytes'));
    const result = await lastValueFrom(
      interceptor.intercept(context('/api/uploads/proof.jpg'), {
        handle: () => of(file),
      }),
    );
    expect(result).toBe(file);
  });

  it('preserves an explicit data: null payload', async () => {
    await expect(transform({ data: null })).resolves.toEqual({ data: null });
  });

  it('preserves data: null when the payload also includes a message', async () => {
    await expect(
      transform({ data: null, message: 'AUTH.LOGOUT_SUCCESS' }),
    ).resolves.toEqual({
      data: null,
      meta: { message: 'AUTH.LOGOUT_SUCCESS' },
    });
  });

  it('preserves data: null when extra envelope fields are present', async () => {
    await expect(
      transform({ data: null, requestId: 'req-1' }),
    ).resolves.toEqual({
      data: null,
      meta: { requestId: 'req-1' },
    });
  });

  it('preserves falsy data values false, 0, and empty string', async () => {
    await expect(transform({ data: false })).resolves.toEqual({ data: false });
    await expect(transform({ data: 0 })).resolves.toEqual({ data: 0 });
    await expect(transform({ data: '' })).resolves.toEqual({ data: '' });
  });

  it('wraps array data without converting it into an object', async () => {
    await expect(transform({ data: [{ id: 'a' }] })).resolves.toEqual({
      data: [{ id: 'a' }],
    });
  });

  it('keeps paginated envelopes with data and total', async () => {
    await expect(
      transform({ data: [{ id: 'a' }], page: 1, limit: 20, total: 1 }),
    ).resolves.toEqual({
      data: [{ id: 'a' }],
      meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
    });
  });

  it('wraps a plain object as data', async () => {
    await expect(
      transform({ id: 'session-1', status: 'abierta' }),
    ).resolves.toEqual({ data: { id: 'session-1', status: 'abierta' } });
  });

  it('wraps a top-level array as data', async () => {
    await expect(transform([{ id: 'a' }])).resolves.toEqual({
      data: [{ id: 'a' }],
    });
  });

  it('wraps primitive controller return values as data', async () => {
    await expect(transform('ok')).resolves.toEqual({ data: 'ok' });
    await expect(transform(12)).resolves.toEqual({ data: 12 });
    await expect(transform(false)).resolves.toEqual({ data: false });
  });

  it('serializes null and undefined controller return values as data: null', async () => {
    await expect(transform(null)).resolves.toEqual({ data: null });
    await expect(transform(undefined)).resolves.toEqual({ data: null });
  });

  it('skips wrapping for server-sent event streams', async () => {
    const payload = { tick: 1 };
    const result = await lastValueFrom(
      interceptor.intercept(
        {
          switchToHttp: () => ({
            getRequest: () => ({
              headers: { accept: 'text/event-stream' },
              url: '/api/dashboard/stream',
            }),
          }),
        } as never,
        { handle: () => of(payload) },
      ),
    );
    expect(result).toBe(payload);
  });
});
