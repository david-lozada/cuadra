import { Logger } from '@nestjs/common';
import * as nodemailer from 'nodemailer';
import { NodemailerAdapter } from '../adapters/nodemailer.adapter';

jest.mock('nodemailer', () => ({
  createTransport: jest.fn(),
}));

describe('NodemailerAdapter', () => {
  const originalEnv = { ...process.env };
  const sendMail = jest.fn();
  let warnSpy: jest.SpyInstance;
  let errorSpy: jest.SpyInstance;

  beforeEach(() => {
    process.env = { ...originalEnv };
    delete process.env.SMTP_HOST;
    delete process.env.SMTP_PORT;
    delete process.env.SMTP_USER;
    delete process.env.SMTP_PASS;
    delete process.env.MAIL_FROM;
    sendMail.mockReset();
    (nodemailer.createTransport as jest.Mock).mockReset();
    (nodemailer.createTransport as jest.Mock).mockReturnValue({ sendMail });
    warnSpy = jest.spyOn(Logger.prototype, 'warn').mockImplementation();
    errorSpy = jest.spyOn(Logger.prototype, 'error').mockImplementation();
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    warnSpy.mockRestore();
    errorSpy.mockRestore();
  });

  const message = {
    to: 'ana@example.com',
    subject: 'Hello',
    text: 'Plain body',
    html: '<p>Plain body</p>',
  };

  it('sends via SMTP and returns true on success', async () => {
    process.env.SMTP_HOST = 'smtp.example.com';
    process.env.SMTP_PORT = '587';
    process.env.SMTP_USER = 'smtp-user';
    process.env.SMTP_PASS = 'smtp-pass';
    process.env.MAIL_FROM = 'noreply@cuadra.app';
    sendMail.mockResolvedValue({ messageId: 'abc' });

    const adapter = new NodemailerAdapter();
    await expect(adapter.send(message)).resolves.toBe(true);

    expect(nodemailer.createTransport).toHaveBeenCalledWith({
      host: 'smtp.example.com',
      port: 587,
      secure: false,
      auth: { user: 'smtp-user', pass: 'smtp-pass' },
    });
    expect(sendMail).toHaveBeenCalledWith({
      from: 'noreply@cuadra.app',
      to: 'ana@example.com',
      subject: 'Hello',
      text: 'Plain body',
      html: '<p>Plain body</p>',
    });
  });

  it('forwards PDF attachments to SMTP', async () => {
    process.env.SMTP_HOST = 'smtp.example.com';
    sendMail.mockResolvedValue({ messageId: 'abc' });
    const pdf = Buffer.from('%PDF-1.4');

    const adapter = new NodemailerAdapter();
    await adapter.send({
      ...message,
      attachments: [
        {
          filename: 'CUAD-2026-000001.pdf',
          content: pdf,
          contentType: 'application/pdf',
        },
      ],
    });

    expect(sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        attachments: [
          {
            filename: 'CUAD-2026-000001.pdf',
            content: pdf,
            contentType: 'application/pdf',
          },
        ],
      }),
    );
  });

  it('defaults SMTP_PORT to 587 and MAIL_FROM when unset', async () => {
    process.env.SMTP_HOST = 'smtp.example.com';
    sendMail.mockResolvedValue({ messageId: 'abc' });

    const adapter = new NodemailerAdapter();
    await adapter.send({
      to: message.to,
      subject: message.subject,
      text: message.text,
    });

    expect(nodemailer.createTransport).toHaveBeenCalledWith(
      expect.objectContaining({
        host: 'smtp.example.com',
        port: 587,
        secure: false,
      }),
    );
    expect(sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        from: 'noreply@cuadra.app',
        html: 'Plain body',
      }),
    );
  });

  it('passes optional from and replyTo through to SMTP', async () => {
    process.env.SMTP_HOST = 'smtp.example.com';
    sendMail.mockResolvedValue({ messageId: 'abc' });

    const adapter = new NodemailerAdapter();
    await adapter.send({
      ...message,
      from: 'Support <support@cuadra.app>',
      replyTo: 'help@example.com',
    });

    expect(sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        from: 'Support <support@cuadra.app>',
        replyTo: 'help@example.com',
      }),
    );
  });

  it('returns false and warns when SMTP_HOST is not configured', async () => {
    const adapter = new NodemailerAdapter();
    await expect(adapter.send(message)).resolves.toBe(false);

    expect(nodemailer.createTransport).not.toHaveBeenCalled();
    expect(warnSpy).toHaveBeenCalledWith(expect.stringMatching(/SMTP_HOST/i));
  });

  it('returns false when SMTP send fails', async () => {
    process.env.SMTP_HOST = 'smtp.example.com';
    sendMail.mockRejectedValue(new Error('connection refused'));

    const adapter = new NodemailerAdapter();
    await expect(adapter.send(message)).resolves.toBe(false);
    expect(errorSpy).toHaveBeenCalled();
  });
});
