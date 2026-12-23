import { Logger } from '@nestjs/common';
import * as nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';
import {
  resolveMailFrom,
  type EmailMessage,
  type EmailProvider,
} from '../email.types';

export class NodemailerAdapter implements EmailProvider {
  private readonly logger = new Logger(NodemailerAdapter.name);
  private transporter: Transporter | null = null;

  async send(message: EmailMessage): Promise<boolean> {
    const transporter = this.getTransporter();
    if (!transporter) {
      this.logger.warn(
        `SMTP_HOST is not configured — skipped email: ${message.subject}`,
      );
      return false;
    }

    try {
      await transporter.sendMail({
        from: resolveMailFrom(message.from),
        to: message.to,
        subject: message.subject,
        text: message.text,
        html: message.html ?? message.text,
        ...(message.replyTo ? { replyTo: message.replyTo } : {}),
        ...(message.attachments?.length
          ? {
              attachments: message.attachments.map((attachment) => ({
                filename: attachment.filename,
                content: attachment.content,
                contentType: attachment.contentType,
              })),
            }
          : {}),
      });
      this.logger.log(`Email sent via SMTP: ${message.subject}`);
      return true;
    } catch (err) {
      this.logger.error(
        `Failed to send email via SMTP: ${message.subject}`,
        err instanceof Error ? err.stack : String(err),
      );
      return false;
    }
  }

  private getTransporter(): Transporter | null {
    if (this.transporter) return this.transporter;

    const host = process.env.SMTP_HOST?.trim();
    if (!host) {
      return null;
    }

    const port = Number(process.env.SMTP_PORT ?? 587);
    const user = process.env.SMTP_USER?.trim();
    const pass = process.env.SMTP_PASS?.trim();

    this.transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: user && pass ? { user, pass } : undefined,
    });

    return this.transporter;
  }
}
