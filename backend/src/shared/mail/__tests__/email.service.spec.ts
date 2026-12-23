import { EmailService } from '../email.service';
import type { EmailMessage, EmailProvider } from '../email.types';

describe('EmailService', () => {
  let adapter: { send: jest.MockedFunction<EmailProvider['send']> };
  let service: EmailService;

  beforeEach(() => {
    adapter = { send: jest.fn().mockResolvedValue(true) };
    service = new EmailService(adapter);
  });

  function lastMessage(): EmailMessage {
    expect(adapter.send).toHaveBeenCalled();
    return adapter.send.mock.calls[adapter.send.mock.calls.length - 1][0];
  }

  it('forwards a generic send to the active adapter', async () => {
    const message: EmailMessage = {
      to: 'ana@example.com',
      subject: 'Hello',
      text: 'Body',
      html: '<p>Body</p>',
      replyTo: 'help@example.com',
    };

    await expect(service.send(message)).resolves.toBe(true);
    expect(adapter.send).toHaveBeenCalledWith(message);
  });

  it('sendPasswordReset builds a reset email and delegates to the adapter', async () => {
    const expiresAt = new Date('2026-12-23T15:00:00.000Z');
    await expect(
      service.sendPasswordReset({
        to: 'ana@example.com',
        resetUrl: 'https://app.cuadra.test/reset-password/?token=abc',
        expiresAt,
      }),
    ).resolves.toBe(true);

    const message = lastMessage();
    expect(message.to).toBe('ana@example.com');
    expect(message.subject).toMatch(/contraseña/i);
    expect(message.text).toContain(
      'https://app.cuadra.test/reset-password/?token=abc',
    );
    expect(message.html).toContain(
      'https://app.cuadra.test/reset-password/?token=abc',
    );
  });

  it('sendSupportRequest builds a support email with replyTo', async () => {
    await expect(
      service.sendSupportRequest({
        to: 'soporte@cuadra.app',
        requesterName: 'Ana Pérez',
        requesterEmail: 'ana@example.com',
        subject: 'No puedo facturar',
        message: 'El POS se queda cargando.',
      }),
    ).resolves.toBe(true);

    const message = lastMessage();
    expect(message.to).toBe('soporte@cuadra.app');
    expect(message.subject).toContain('No puedo facturar');
    expect(message.text).toContain('Ana Pérez');
    expect(message.text).toContain('ana@example.com');
    expect(message.text).toContain('El POS se queda cargando.');
    expect(message.replyTo).toBe('ana@example.com');
  });

  it('sendSubscriptionApproved includes plan and expiry', async () => {
    await service.sendSubscriptionApproved({
      to: 'exec@example.com',
      organizationName: 'Acme',
      planLabel: 'Negocio',
      expiresAt: new Date('2027-01-22T00:00:00.000Z'),
    });

    const message = lastMessage();
    expect(message.to).toBe('exec@example.com');
    expect(message.subject).toMatch(/aprobado/i);
    expect(message.subject).toContain('Acme');
    expect(message.text).toContain('Negocio');
    expect(message.text).toMatch(/vencimiento/i);
  });

  it('sendSubscriptionApproved attaches the commercial receipt PDF', async () => {
    const pdf = Buffer.from('%PDF-1.4 receipt');
    await service.sendSubscriptionApproved({
      to: 'exec@example.com',
      organizationName: 'Acme',
      planLabel: 'Negocio',
      expiresAt: new Date('2027-01-22T00:00:00.000Z'),
      invoiceNumber: 'CUAD-2026-000001',
      pdfAttachment: { filename: 'CUAD-2026-000001.pdf', content: pdf },
    });

    const message = lastMessage();
    expect(message.text).toContain('CUAD-2026-000001');
    expect(message.attachments).toEqual([
      {
        filename: 'CUAD-2026-000001.pdf',
        content: pdf,
        contentType: 'application/pdf',
      },
    ]);
  });

  it('sendSubscriptionRejected includes the rejection reason', async () => {
    await service.sendSubscriptionRejected({
      to: 'exec@example.com',
      organizationName: 'Acme',
      planLabel: 'Negocio',
      notes: 'Referencia ilegible',
    });

    const message = lastMessage();
    expect(message.subject).toMatch(/rechazado/i);
    expect(message.text).toContain('Referencia ilegible');
  });

  it('sendSubscriptionPaymentSubmitted includes amount and method', async () => {
    await service.sendSubscriptionPaymentSubmitted({
      to: 'admin@cuadra.app',
      organizationName: 'Acme',
      planLabel: 'Negocio',
      billingInterval: 'annual',
      amountUsd: 290,
      method: 'pago_movil',
    });

    const message = lastMessage();
    expect(message.subject).toMatch(/pago de suscripción/i);
    expect(message.text).toContain('Acme');
    expect(message.text).toContain('Negocio');
    expect(message.text).toContain('$290.00');
    expect(message.text).toContain('pago_movil');
    expect(message.text).toMatch(/anual/i);
  });

  it('sendImpersonationRequest includes reason, duration, and settings URL', async () => {
    await service.sendImpersonationRequest({
      to: 'cliente@cuadra.app',
      requesterName: 'Luis Admin',
      reason: 'Revisar factura',
      durationMinutes: 60,
      expiresAt: new Date('2026-12-23T12:00:00.000Z'),
      settingsUrl: 'https://app.cuadra.test/settings/',
    });

    const message = lastMessage();
    expect(message.to).toBe('cliente@cuadra.app');
    expect(message.subject).toMatch(/acceso de soporte/i);
    expect(message.text).toContain('Luis Admin');
    expect(message.text).toContain('Revisar factura');
    expect(message.text).toContain('60');
    expect(message.text).toContain('https://app.cuadra.test/settings/');
    expect(message.html).toContain('Luis Admin');
  });

  it('sendInvite includes organization, role, and invite URL', async () => {
    await service.sendInvite({
      to: 'nuevo@example.com',
      organizationName: 'Acme',
      roleName: 'Gerente',
      inviteUrl: 'https://app.cuadra.test/invite/?code=abc',
      expiresAt: new Date('2026-12-29T00:00:00.000Z'),
    });

    const message = lastMessage();
    expect(message.subject).toContain('Acme');
    expect(message.text).toContain('Gerente');
    expect(message.text).toContain('https://app.cuadra.test/invite/?code=abc');
  });

  it('returns false when the adapter fails', async () => {
    adapter.send.mockResolvedValue(false);
    await expect(
      service.sendPasswordReset({
        to: 'ana@example.com',
        resetUrl: 'https://app.cuadra.test/reset',
        expiresAt: new Date(),
      }),
    ).resolves.toBe(false);
  });
});
