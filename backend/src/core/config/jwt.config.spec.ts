import jwtConfig, { createJwtModuleOptions } from './jwt.config';

describe('jwt access-token config', () => {
  const previous = process.env.JWT_EXPIRES_IN;

  afterEach(() => {
    if (previous === undefined) {
      delete process.env.JWT_EXPIRES_IN;
    } else {
      process.env.JWT_EXPIRES_IN = previous;
    }
  });

  it('defaults to a 15 minute access token', () => {
    delete process.env.JWT_EXPIRES_IN;
    expect(jwtConfig().expiresIn).toBe('15m');
  });

  it('does not apply a stale JWT_EXPIRES_IN=7d to access tokens', () => {
    process.env.JWT_EXPIRES_IN = '7d';
    expect(jwtConfig().expiresIn).toBe('15m');
    expect(jwtConfig().expiresInSeconds).toBe(900);
  });

  it('honors JWT_EXPIRES_IN when it is at most 15 minutes', () => {
    process.env.JWT_EXPIRES_IN = '5m';
    expect(jwtConfig().expiresIn).toBe('5m');
    expect(jwtConfig().expiresInSeconds).toBe(300);
    expect(createJwtModuleOptions('secret', '5m').signOptions?.expiresIn).toBe(
      300,
    );
  });

  it('builds module options at 15 minutes when the env value is too long', () => {
    expect(createJwtModuleOptions('secret', '7d').signOptions?.expiresIn).toBe(
      900,
    );
  });
});
