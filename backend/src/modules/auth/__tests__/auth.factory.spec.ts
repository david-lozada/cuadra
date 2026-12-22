import { JwtService } from '@nestjs/jwt';
import { AuthFactory } from '../auth.factory';
import { UserEntity } from '../../users/entities/user.entity';
import { createTestUserEntity } from './fixtures/auth.fixture';

describe('AuthFactory access token expiry', () => {
  const previous = process.env.JWT_EXPIRES_IN;

  afterEach(() => {
    if (previous === undefined) {
      delete process.env.JWT_EXPIRES_IN;
    } else {
      process.env.JWT_EXPIRES_IN = previous;
    }
  });

  function factory() {
    const jwtService = { sign: jest.fn().mockReturnValue('signed.token') };
    return {
      jwtService,
      factory: new AuthFactory(jwtService as unknown as JwtService),
      user: createTestUserEntity() as UserEntity,
    };
  }

  it('signs a short JWT_EXPIRES_IN onto the access token and the response', () => {
    process.env.JWT_EXPIRES_IN = '5m';
    const { jwtService, factory: authFactory, user } = factory();

    authFactory.createAccessToken(user);

    expect(jwtService.sign).toHaveBeenCalledWith(
      expect.objectContaining({
        sub: user.id,
        type: 'access',
        kind: 'tenant',
      }),
      { expiresIn: 300 },
    );
    expect(
      authFactory.createLoginResponse(user, 'refresh.token').expiresIn,
    ).toBe(300);
  });

  it('keeps access tokens at 15 minutes when JWT_EXPIRES_IN is 7d', () => {
    process.env.JWT_EXPIRES_IN = '7d';
    const { jwtService, factory: authFactory, user } = factory();

    authFactory.createOrgAccessToken(user, 'org-1', 'admin');

    expect(jwtService.sign).toHaveBeenCalledWith(
      expect.objectContaining({
        orgId: 'org-1',
        orgRole: 'admin',
        kind: 'tenant',
        type: 'access',
      }),
      { expiresIn: 900 },
    );
    expect(
      authFactory.createLoginResponse(user, 'refresh.token').expiresIn,
    ).toBe(900);
  });

  it('signs platform tokens without orgId', () => {
    const { jwtService, factory: authFactory, user } = factory();
    authFactory.createAccessToken({ ...user, kind: 'platform' });
    expect(jwtService.sign).toHaveBeenCalledWith(
      expect.objectContaining({
        sub: user.id,
        kind: 'platform',
        role: user.role?.slug,
      }),
      expect.any(Object),
    );
    const payload = jwtService.sign.mock.calls[0][0] as Record<string, unknown>;
    expect(payload.orgId).toBeUndefined();
  });
});
