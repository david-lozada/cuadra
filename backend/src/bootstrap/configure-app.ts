import { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';

/** Bounded JSON/urlencoded limit so offline POS sync batches are not cut off at 100kb. */
export const JSON_BODY_LIMIT = '5mb';

export function resolveTrustProxy(
  env: NodeJS.ProcessEnv = process.env,
): boolean | number {
  const raw = env.TRUST_PROXY?.trim().toLowerCase();
  if (raw === 'false' || raw === '0' || raw === 'off') return false;
  if (raw === 'true' || raw === 'on') return true;
  if (raw && /^\d+$/.test(raw)) return Number(raw);
  if (env.RENDER === 'true' || env.NODE_ENV === 'production') return 1;
  return false;
}

export function resolveCorsOrigins(frontendUrl?: string): string[] {
  const raw = frontendUrl?.trim() || 'http://localhost:3000';
  return raw
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
}

export function configureApp(app: NestExpressApplication): void {
  app.enableShutdownHooks();
  app.set('trust proxy', resolveTrustProxy());

  // Register before init so Nest skips the default 100kb parsers.
  app.useBodyParser('json', { limit: JSON_BODY_LIMIT });
  app.useBodyParser('urlencoded', {
    extended: true,
    limit: JSON_BODY_LIMIT,
  });

  app.use(
    helmet({
      // Split domains: Cloudflare Pages loads API/R2 responses cross-origin.
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", "'unsafe-inline'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:', 'blob:', 'https:'],
          fontSrc: ["'self'"],
          connectSrc: ["'self'"],
        },
      },
      hsts: {
        maxAge: 31536000,
        includeSubDomains: true,
        preload: true,
      },
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
      xContentTypeOptions: true,
      xFrameOptions: { action: 'deny' },
    }),
  );

  app.use(
    (
      _req: import('express').Request,
      res: import('express').Response,
      next: import('express').NextFunction,
    ) => {
      res.setHeader(
        'Permissions-Policy',
        'camera=(), microphone=(), geolocation=()',
      );
      next();
    },
  );

  app.enableCors({
    origin: resolveCorsOrigins(process.env.FRONTEND_URL),
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'Accept',
      'Accept-Language',
      'x-organization-id',
      'x-company-id',
    ],
    credentials: true,
  });
}
