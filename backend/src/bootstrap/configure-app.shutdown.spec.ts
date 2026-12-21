import { NestExpressApplication } from '@nestjs/platform-express';
import { configureApp } from './configure-app';

describe('configureApp shutdown hooks', () => {
  it('enables Nest shutdown hooks so SIGTERM drains in-flight requests', () => {
    const app = {
      enableShutdownHooks: jest.fn(),
      set: jest.fn(),
      useBodyParser: jest.fn(),
      use: jest.fn(),
      enableCors: jest.fn(),
      setGlobalPrefix: jest.fn(),
    } as unknown as NestExpressApplication;

    configureApp(app);

    expect(app.enableShutdownHooks).toHaveBeenCalledTimes(1);
  });
});
