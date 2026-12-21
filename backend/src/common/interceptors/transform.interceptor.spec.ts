import { StreamableFile } from '@nestjs/common';
import { of, lastValueFrom } from 'rxjs';
import { TransformInterceptor } from './transform.interceptor';

describe('TransformInterceptor', () => {
  const i18n = { translate: (key: string) => key };
  const interceptor = new TransformInterceptor(i18n as never);

  function context() {
    return {
      switchToHttp: () => ({
        getRequest: () => ({ headers: {}, url: '/api/uploads/proof.jpg' }),
      }),
    } as never;
  }

  it('does not wrap StreamableFile responses in the JSON envelope', async () => {
    const file = new StreamableFile(Buffer.from('proof-bytes'));
    const result = await lastValueFrom(
      interceptor.intercept(context(), { handle: () => of(file) }),
    );
    expect(result).toBe(file);
  });
});
