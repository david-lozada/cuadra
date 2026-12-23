export interface EmailAttachment {
  filename: string;
  content: Buffer;
  contentType?: string;
}

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
  from?: string;
  replyTo?: string;
  attachments?: EmailAttachment[];
}

export interface EmailProvider {
  send(message: EmailMessage): Promise<boolean>;
}

export const DEFAULT_MAIL_FROM = 'noreply@cuadra.app';

export function resolveMailFrom(explicit?: string): string {
  return explicit?.trim() || process.env.MAIL_FROM?.trim() || DEFAULT_MAIL_FROM;
}
