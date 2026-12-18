import { registerAs } from '@nestjs/config';
import type { JwtModuleOptions } from '@nestjs/jwt';

/** Access tokens stay short. Refresh tokens are stored for 7 days. */
export const ACCESS_TOKEN_EXPIRES_IN = '15m';
export const ACCESS_TOKEN_EXPIRES_SECONDS = 15 * 60;

const UNIT_SECONDS: Record<string, number> = {
  s: 1,
  m: 60,
  h: 60 * 60,
  d: 24 * 60 * 60,
};

export function parseExpiresInSeconds(value: string): number | null {
  const trimmed = value.trim();
  const match = /^(\d+)([smhd])$/i.exec(trimmed);
  if (match) {
    const unit = match[2].toLowerCase();
    return Number(match[1]) * UNIT_SECONDS[unit];
  }
  if (/^\d+$/.test(trimmed)) {
    return Number(trimmed);
  }
  return null;
}

/**
 * JWT_EXPIRES_IN controls the access token.
 * Missing, invalid, or longer-than-15m values stay at 15m so a stale `7d` cannot lengthen it.
 */
export function resolveAccessTokenExpiresIn(raw?: string): {
  expiresIn: string;
  expiresInSeconds: number;
} {
  const fallback = {
    expiresIn: ACCESS_TOKEN_EXPIRES_IN,
    expiresInSeconds: ACCESS_TOKEN_EXPIRES_SECONDS,
  };
  if (raw == null || raw.trim() === '') {
    return fallback;
  }
  const seconds = parseExpiresInSeconds(raw);
  if (
    seconds == null ||
    seconds <= 0 ||
    seconds > ACCESS_TOKEN_EXPIRES_SECONDS
  ) {
    return fallback;
  }
  const match = /^(\d+)([smhd])$/i.exec(raw.trim());
  return {
    expiresIn: match ? `${match[1]}${match[2].toLowerCase()}` : `${seconds}s`,
    expiresInSeconds: seconds,
  };
}

export function accessTokenExpiresInSeconds(): number {
  return resolveAccessTokenExpiresIn(process.env.JWT_EXPIRES_IN)
    .expiresInSeconds;
}

export function createJwtModuleOptions(
  secret: string,
  expiresInEnv?: string,
): JwtModuleOptions {
  return {
    secret,
    signOptions: {
      expiresIn: resolveAccessTokenExpiresIn(expiresInEnv).expiresInSeconds,
    },
  };
}

export default registerAs('jwt', () => {
  const expiry = resolveAccessTokenExpiresIn(process.env.JWT_EXPIRES_IN);
  return {
    secret: process.env.JWT_SECRET || '',
    expiresIn: expiry.expiresIn,
    expiresInSeconds: expiry.expiresInSeconds,
  };
});
