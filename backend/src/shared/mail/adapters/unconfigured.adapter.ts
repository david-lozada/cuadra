import { Logger } from '@nestjs/common';
import type { EmailMessage, EmailProvider } from '../email.types';

export class UnconfiguredEmailAdapter implements EmailProvider {
  private readonly logger = new Logger(UnconfiguredEmailAdapter.name);

  constructor(
    private readonly reason = 'Email provider is not configured — skipped sending email',
  ) {}

  async send(message: EmailMessage): Promise<boolean> {
    this.logger.warn(`${this.reason}: ${message.subject}`);
    return false;
  }
}
