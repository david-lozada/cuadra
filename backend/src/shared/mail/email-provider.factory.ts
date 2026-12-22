import { Logger } from '@nestjs/common';
import { NodemailerAdapter } from './adapters/nodemailer.adapter';
import { ResendAdapter } from './adapters/resend.adapter';
import { UnconfiguredEmailAdapter } from './adapters/unconfigured.adapter';
import type { EmailProvider } from './email.types';

const logger = new Logger('EmailProviderFactory');

export function createEmailAdapter(
  env: NodeJS.ProcessEnv = process.env,
): EmailProvider {
  const requested = env.EMAIL_PROVIDER?.trim().toLowerCase();

  if (requested === 'resend') {
    return new ResendAdapter();
  }
  if (requested === 'nodemailer' || requested === 'smtp') {
    return new NodemailerAdapter();
  }
  if (requested) {
    const reason = `Invalid EMAIL_PROVIDER "${env.EMAIL_PROVIDER}" — expected resend, nodemailer, or smtp`;
    logger.error(reason);
    return new UnconfiguredEmailAdapter(reason);
  }

  if (env.RESEND_API_KEY?.trim()) {
    return new ResendAdapter();
  }
  if (env.SMTP_HOST?.trim()) {
    return new NodemailerAdapter();
  }

  const reason =
    'Email provider is not configured (set EMAIL_PROVIDER, RESEND_API_KEY, or SMTP_HOST)';
  logger.warn(reason);
  return new UnconfiguredEmailAdapter(reason);
}
