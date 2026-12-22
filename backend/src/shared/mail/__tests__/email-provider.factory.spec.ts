import { Logger } from '@nestjs/common';
import { NodemailerAdapter } from '../adapters/nodemailer.adapter';
import { ResendAdapter } from '../adapters/resend.adapter';
import { UnconfiguredEmailAdapter } from '../adapters/unconfigured.adapter';
import { createEmailAdapter } from '../email-provider.factory';

describe('createEmailAdapter', () => {
  const originalEnv = { ...process.env };
  let warnSpy: jest.SpyInstance;
  let errorSpy: jest.SpyInstance;

  beforeEach(() => {
    process.env = { ...originalEnv };
    delete process.env.EMAIL_PROVIDER;
    delete process.env.RESEND_API_KEY;
    delete process.env.SMTP_HOST;
    warnSpy = jest.spyOn(Logger.prototype, 'warn').mockImplementation();
    errorSpy = jest.spyOn(Logger.prototype, 'error').mockImplementation();
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    warnSpy.mockRestore();
    errorSpy.mockRestore();
  });

  it('selects ResendAdapter when EMAIL_PROVIDER=resend', () => {
    process.env.EMAIL_PROVIDER = 'resend';
    expect(createEmailAdapter()).toBeInstanceOf(ResendAdapter);
  });

  it('selects NodemailerAdapter when EMAIL_PROVIDER=nodemailer', () => {
    process.env.EMAIL_PROVIDER = 'nodemailer';
    expect(createEmailAdapter()).toBeInstanceOf(NodemailerAdapter);
  });

  it('selects NodemailerAdapter when EMAIL_PROVIDER=smtp', () => {
    process.env.EMAIL_PROVIDER = 'smtp';
    expect(createEmailAdapter()).toBeInstanceOf(NodemailerAdapter);
  });

  it('auto-detects Resend when EMAIL_PROVIDER is omitted and RESEND_API_KEY is set', () => {
    process.env.RESEND_API_KEY = 're_test_key';
    process.env.SMTP_HOST = 'smtp.example.com';
    expect(createEmailAdapter()).toBeInstanceOf(ResendAdapter);
  });

  it('auto-detects Nodemailer when EMAIL_PROVIDER is omitted and only SMTP_HOST is set', () => {
    process.env.SMTP_HOST = 'smtp.example.com';
    expect(createEmailAdapter()).toBeInstanceOf(NodemailerAdapter);
  });

  it('returns an unconfigured adapter and warns when no provider can be detected', async () => {
    const adapter = createEmailAdapter();
    expect(adapter).toBeInstanceOf(UnconfiguredEmailAdapter);
    await expect(
      adapter.send({
        to: 'ana@example.com',
        subject: 'Hello',
        text: 'Body',
      }),
    ).resolves.toBe(false);
    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringMatching(/email provider|not configured/i),
    );
  });

  it('fails safely and logs when EMAIL_PROVIDER is invalid', async () => {
    process.env.EMAIL_PROVIDER = 'mailgun';
    const adapter = createEmailAdapter();
    expect(adapter).toBeInstanceOf(UnconfiguredEmailAdapter);
    await expect(
      adapter.send({
        to: 'ana@example.com',
        subject: 'Hello',
        text: 'Body',
      }),
    ).resolves.toBe(false);

    const logged = [...errorSpy.mock.calls, ...warnSpy.mock.calls]
      .flat()
      .map(String)
      .join(' ');
    expect(logged).toMatch(/mailgun|invalid|EMAIL_PROVIDER/i);
  });
});
