import { Logger } from '@nestjs/common';
import { ResendAdapter } from '../adapters/resend.adapter';

describe('ResendAdapter', () => {
  const originalEnv = { ...process.env };
  const originalFetch = global.fetch;
  let warnSpy: jest.SpyInstance;
  let errorSpy: jest.SpyInstance;

  beforeEach(() => {
    process.env = { ...originalEnv };
    delete process.env.RESEND_API_KEY;
    delete process.env.MAIL_FROM;
    warnSpy = jest.spyOn(Logger.prototype, 'warn').mockImplementation();
    errorSpy = jest.spyOn(Logger.prototype, 'error').mockImplementation();
    global.fetch = jest.fn();
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    global.fetch = originalFetch;
    warnSpy.mockRestore();
    errorSpy.mockRestore();
  });

  const message = {
    to: 'ana@example.com',
    subject: 'Hello',
    text: 'Plain body',
    html: '<p>Plain body</p>',
  };

  it('sends email over HTTPS and returns true on a 2xx response', async () => {
    process.env.RESEND_API_KEY = 're_test_key';
    process.env.MAIL_FROM = 'Cuadra <noreply@cuadra.app>';
    (global.fetch as jest.Mock).mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ id: 'email_123' }),
      text: async () => JSON.stringify({ id: 'email_123' }),
    });

    const adapter = new ResendAdapter();
    await expect(adapter.send(message)).resolves.toBe(true);

    expect(global.fetch).toHaveBeenCalledTimes(1);
    const [url, init] = (global.fetch as jest.Mock).mock.calls[0] as [
      string,
      RequestInit,
    ];
    expect(url).toBe('https://api.resend.com/emails');
    expect(init.method).toBe('POST');
    expect(init.headers).toEqual(
      expect.objectContaining({
        Authorization: 'Bearer re_test_key',
        'Content-Type': 'application/json',
      }),
    );
    expect(JSON.parse(String(init.body))).toEqual({
      from: 'Cuadra <noreply@cuadra.app>',
      to: ['ana@example.com'],
      subject: 'Hello',
      text: 'Plain body',
      html: '<p>Plain body</p>',
    });
  });

  it('sends PDF attachments as base64 to Resend', async () => {
    process.env.RESEND_API_KEY = 're_test_key';
    (global.fetch as jest.Mock).mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ id: 'email_123' }),
      text: async () => '',
    });
    const pdf = Buffer.from('%PDF-1.4');

    const adapter = new ResendAdapter();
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

    const [, init] = (global.fetch as jest.Mock).mock.calls[0] as [
      string,
      RequestInit,
    ];
    expect(JSON.parse(String(init.body))).toEqual(
      expect.objectContaining({
        attachments: [
          {
            filename: 'CUAD-2026-000001.pdf',
            content: pdf.toString('base64'),
            content_type: 'application/pdf',
          },
        ],
      }),
    );
  });

  it('includes replyTo when the message provides it', async () => {
    process.env.RESEND_API_KEY = 're_test_key';
    process.env.MAIL_FROM = 'noreply@cuadra.app';
    (global.fetch as jest.Mock).mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ id: 'email_123' }),
      text: async () => '',
    });

    const adapter = new ResendAdapter();
    await adapter.send({
      ...message,
      replyTo: 'help@example.com',
      from: 'Support <support@cuadra.app>',
    });

    const [, init] = (global.fetch as jest.Mock).mock.calls[0] as [
      string,
      RequestInit,
    ];
    expect(JSON.parse(String(init.body))).toEqual(
      expect.objectContaining({
        from: 'Support <support@cuadra.app>',
        reply_to: 'help@example.com',
      }),
    );
  });

  it('returns false and warns when RESEND_API_KEY is missing', async () => {
    const adapter = new ResendAdapter();
    await expect(adapter.send(message)).resolves.toBe(false);

    expect(global.fetch).not.toHaveBeenCalled();
    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringMatching(/RESEND_API_KEY/i),
    );
  });

  it('returns false and logs status plus error message on a non-2xx response', async () => {
    process.env.RESEND_API_KEY = 're_secret_should_not_leak';
    (global.fetch as jest.Mock).mockResolvedValue({
      ok: false,
      status: 422,
      json: async () => ({
        statusCode: 422,
        message: 'Invalid `from` field',
        name: 'validation_error',
      }),
      text: async () =>
        JSON.stringify({
          statusCode: 422,
          message: 'Invalid `from` field',
          name: 'validation_error',
        }),
    });

    const adapter = new ResendAdapter();
    await expect(adapter.send(message)).resolves.toBe(false);

    const logged = [...errorSpy.mock.calls, ...warnSpy.mock.calls]
      .flat()
      .map(String)
      .join(' ');
    expect(logged).toMatch(/422/);
    expect(logged).toMatch(/Invalid `from` field/);
    expect(logged).not.toContain('re_secret_should_not_leak');
  });

  it('returns false when fetch throws', async () => {
    process.env.RESEND_API_KEY = 're_test_key';
    (global.fetch as jest.Mock).mockRejectedValue(new Error('network down'));

    const adapter = new ResendAdapter();
    await expect(adapter.send(message)).resolves.toBe(false);
    expect(errorSpy).toHaveBeenCalled();
  });
});
