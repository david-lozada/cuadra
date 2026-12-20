import { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import request from 'supertest';
import { AuthController } from '../auth.controller';
import { AuthService } from '../auth.service';
import { loginThrottleLimit } from '../login-throttle';

describe('loginThrottleLimit', () => {
  it('is 5 per minute outside tests and higher under jest', () => {
    expect(loginThrottleLimit('production')).toBe(5);
    expect(loginThrottleLimit('test')).toBe(100);

    const previous = process.env.NODE_ENV;
    delete process.env.NODE_ENV;
    try {
      expect(loginThrottleLimit()).toBe(5);
    } finally {
      process.env.NODE_ENV = previous;
    }
  });
});

describe('AuthController login throttling', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [ThrottlerModule.forRoot([{ ttl: 60_000, limit: 100 }])],
      controllers: [AuthController],
      providers: [
        {
          provide: AuthService,
          useValue: {
            login: jest.fn().mockResolvedValue({ data: { ok: true } }),
          },
        },
        { provide: APP_GUARD, useClass: ThrottlerGuard },
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('counts each login once against the test limit', async () => {
    const server = app.getHttpServer();
    for (let attempt = 0; attempt < 100; attempt += 1) {
      const res = await request(server)
        .post('/auth/login')
        .send({ email: 'a@b.co', password: 'secret' });
      expect(res.status).not.toBe(429);
    }

    const blocked = await request(server)
      .post('/auth/login')
      .send({ email: 'a@b.co', password: 'secret' });
    expect(blocked.status).toBe(429);
  });

  it('does not stack a second ThrottlerGuard on auth routes', () => {
    const handlers = [
      'login',
      'getInvite',
      'register',
      'refresh',
      'changePassword',
    ] as const;
    for (const name of handlers) {
      const guards: unknown[] =
        Reflect.getMetadata(GUARDS_METADATA, AuthController.prototype[name]) ??
        [];
      expect(guards).not.toContain(ThrottlerGuard);
    }
  });
});
