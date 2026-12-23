import { Logger } from '@nestjs/common';
import {
  resolveMailFrom,
  type EmailMessage,
  type EmailProvider,
} from '../email.types';

const RESEND_EMAILS_URL = 'https://api.resend.com/emails';

export class ResendAdapter implements EmailProvider {
  private readonly logger = new Logger(ResendAdapter.name);

  async send(message: EmailMessage): Promise<boolean> {
    const apiKey = process.env.RESEND_API_KEY?.trim();
    if (!apiKey) {
      this.logger.warn(
        `RESEND_API_KEY is not configured — skipped email: ${message.subject}`,
      );
      return false;
    }

    const payload: Record<string, unknown> = {
      from: resolveMailFrom(message.from),
      to: [message.to],
      subject: message.subject,
      text: message.text,
    };
    if (message.html) {
      payload.html = message.html;
    }
    if (message.replyTo) {
      payload.reply_to = message.replyTo;
    }
    if (message.attachments?.length) {
      payload.attachments = message.attachments.map((attachment) => ({
        filename: attachment.filename,
        content: attachment.content.toString('base64'),
        content_type: attachment.contentType,
      }));
    }

    try {
      const response = await fetch(RESEND_EMAILS_URL, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errorMessage = await readResendError(response);
        this.logger.error(
          `Resend rejected email (${response.status}): ${errorMessage}`,
        );
        return false;
      }

      this.logger.log(`Email sent via Resend: ${message.subject}`);
      return true;
    } catch (err) {
      this.logger.error(
        `Failed to send email via Resend: ${message.subject}`,
        err instanceof Error ? err.stack : String(err),
      );
      return false;
    }
  }
}

async function readResendError(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { message?: unknown };
    if (typeof body?.message === 'string' && body.message.trim()) {
      return body.message;
    }
  } catch {
    // Fall through to text parsing when the body is not JSON.
  }

  try {
    const text = await response.text();
    if (text.trim()) return text.trim();
  } catch {
    // Ignore body read failures; status is already logged by the caller.
  }

  return 'unknown error';
}
