import { Inject, Injectable } from '@nestjs/common';
import { EMAIL_ADAPTER } from './email.tokens';
import { escapeHtml } from './escape-html';
import type { EmailMessage, EmailProvider } from './email.types';

@Injectable()
export class EmailService {
  constructor(@Inject(EMAIL_ADAPTER) private readonly adapter: EmailProvider) {}

  send(message: EmailMessage): Promise<boolean> {
    return this.adapter.send(message);
  }

  async sendInvite(params: {
    to: string;
    organizationName: string;
    roleName: string;
    inviteUrl: string;
    expiresAt: Date;
  }): Promise<boolean> {
    const expires = params.expiresAt.toLocaleDateString('es-VE');
    const subject = `Invitación a ${params.organizationName} — Cuadra`;
    const text = [
      `Te invitaron a unirte a ${params.organizationName} en Cuadra como ${params.roleName}.`,
      '',
      `Abre este enlace para crear tu cuenta:`,
      params.inviteUrl,
      '',
      `El enlace vence el ${expires}.`,
      '',
      'Si no esperabas esta invitación, ignora este correo.',
    ].join('\n');

    const html = `
      <p>Te invitaron a unirte a <strong>${escapeHtml(params.organizationName)}</strong> en Cuadra como <strong>${escapeHtml(params.roleName)}</strong>.</p>
      <p><a href="${escapeHtml(params.inviteUrl)}">Crear tu cuenta</a></p>
      <p style="color:#666;font-size:14px">El enlace vence el ${escapeHtml(expires)}.</p>
      <p style="color:#666;font-size:14px">Si no esperabas esta invitación, ignora este correo.</p>
    `.trim();

    return this.send({ to: params.to, subject, text, html });
  }

  async sendPasswordReset(params: {
    to: string;
    resetUrl: string;
    expiresAt: Date;
  }): Promise<boolean> {
    const expires = params.expiresAt.toLocaleString('es-VE');
    const subject = 'Restablece tu contraseña — Cuadra';
    const text = [
      'Recibimos una solicitud para restablecer tu contraseña de Cuadra.',
      '',
      'Abre este enlace para elegir una nueva contraseña:',
      params.resetUrl,
      '',
      `El enlace vence el ${expires} y solo se puede usar una vez.`,
      '',
      'Si no pediste este cambio, ignora este correo.',
    ].join('\n');

    const html = `
      <p>Recibimos una solicitud para restablecer tu contraseña de Cuadra.</p>
      <p><a href="${escapeHtml(params.resetUrl)}">Elegir una nueva contraseña</a></p>
      <p style="color:#666;font-size:14px">El enlace vence el ${escapeHtml(expires)} y solo se puede usar una vez.</p>
      <p style="color:#666;font-size:14px">Si no pediste este cambio, ignora este correo.</p>
    `.trim();

    return this.send({ to: params.to, subject, text, html });
  }

  async sendSupportRequest(params: {
    to: string;
    requesterName: string;
    requesterEmail: string;
    subject: string;
    message: string;
  }): Promise<boolean> {
    const subject = `Solicitud de soporte — ${params.subject}`;
    const text = [
      `Nueva solicitud de soporte de ${params.requesterName} (${params.requesterEmail}).`,
      '',
      `Asunto: ${params.subject}`,
      '',
      params.message,
    ].join('\n');

    const html = `
      <p>Nueva solicitud de soporte de <strong>${escapeHtml(params.requesterName)}</strong> (${escapeHtml(params.requesterEmail)}).</p>
      <p>Asunto: ${escapeHtml(params.subject)}</p>
      <p>${escapeHtml(params.message)}</p>
    `.trim();

    return this.send({
      to: params.to,
      subject,
      text,
      html,
      replyTo: params.requesterEmail,
    });
  }

  async sendSubscriptionPaymentSubmitted(params: {
    to: string;
    organizationName: string;
    planLabel: string;
    billingInterval: string;
    amountUsd: number;
    method: string;
  }): Promise<boolean> {
    const intervalLabel =
      params.billingInterval === 'annual' ? 'anual' : 'mensual';
    const subject = `Nuevo pago de suscripción — ${params.organizationName}`;
    const text = [
      `Se recibió un pago de suscripción pendiente de revisión.`,
      '',
      `Organización: ${params.organizationName}`,
      `Plan: ${params.planLabel}`,
      `Intervalo: ${intervalLabel}`,
      `Monto: $${params.amountUsd.toFixed(2)} USD`,
      `Método: ${params.method}`,
    ].join('\n');

    return this.send({ to: params.to, subject, text });
  }

  async sendSubscriptionApproved(params: {
    to: string;
    organizationName: string;
    planLabel: string;
    expiresAt: Date | null;
    invoiceNumber?: string | null;
    pdfAttachment?: { filename: string; content: Buffer } | null;
    discountCode?: string | null;
    originalAmountUsd?: number;
    discountAmountUsd?: number;
    amountUsd?: number;
  }): Promise<boolean> {
    const subject = `Pago de suscripción aprobado — ${params.organizationName}`;
    const text = [
      `El pago de suscripción de ${params.organizationName} fue aprobado.`,
      `Plan: ${params.planLabel}`,
      params.discountCode && (params.discountAmountUsd ?? 0) > 0
        ? `Descuento (${params.discountCode}): -$${(params.discountAmountUsd ?? 0).toFixed(2)} USD`
        : '',
      params.originalAmountUsd != null && (params.discountAmountUsd ?? 0) > 0
        ? `Subtotal: $${params.originalAmountUsd.toFixed(2)} USD`
        : '',
      params.amountUsd != null
        ? `Total pagado: $${params.amountUsd.toFixed(2)} USD`
        : '',
      params.expiresAt
        ? `Nueva fecha de vencimiento: ${params.expiresAt.toLocaleDateString('es-VE')}`
        : '',
      params.invoiceNumber
        ? `Comprobante comercial: ${params.invoiceNumber}`
        : '',
      params.pdfAttachment
        ? 'Adjuntamos el comprobante comercial de pago (documento no fiscal).'
        : '',
    ]
      .filter(Boolean)
      .join('\n');

    return this.send({
      to: params.to,
      subject,
      text,
      attachments: params.pdfAttachment
        ? [
            {
              filename: params.pdfAttachment.filename,
              content: params.pdfAttachment.content,
              contentType: 'application/pdf',
            },
          ]
        : undefined,
    });
  }

  async sendSubscriptionRejected(params: {
    to: string;
    organizationName: string;
    planLabel: string;
    notes: string | null;
  }): Promise<boolean> {
    const subject = `Pago de suscripción rechazado — ${params.organizationName}`;
    const text = [
      `El pago de suscripción de ${params.organizationName} fue rechazado.`,
      `Plan: ${params.planLabel}`,
      params.notes ? `Motivo: ${params.notes}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    return this.send({ to: params.to, subject, text });
  }

  async sendImpersonationRequest(params: {
    to: string;
    requesterName: string;
    reason: string;
    durationMinutes: number;
    expiresAt: Date;
    settingsUrl: string;
  }): Promise<boolean> {
    const expires = params.expiresAt.toLocaleString('es-VE');
    const subject = 'Solicitud de acceso de soporte — Cuadra';
    const text = [
      `${params.requesterName} del equipo de Cuadra solicitó acceso de soporte a tu cuenta.`,
      '',
      `Motivo: ${params.reason}`,
      `Duración solicitada: ${params.durationMinutes} minutos.`,
      '',
      'Abre esta página para aceptar o rechazar la solicitud:',
      params.settingsUrl,
      '',
      `La solicitud vence el ${expires}.`,
      '',
      'Si no esperabas este mensaje, puedes rechazar la solicitud.',
    ].join('\n');

    const html = `
      <p><strong>${escapeHtml(params.requesterName)}</strong> del equipo de Cuadra solicitó acceso de soporte a tu cuenta.</p>
      <p>Motivo: ${escapeHtml(params.reason)}</p>
      <p>Duración solicitada: ${params.durationMinutes} minutos.</p>
      <p><a href="${escapeHtml(params.settingsUrl)}">Revisar solicitud de acceso de soporte</a></p>
      <p style="color:#666;font-size:14px">La solicitud vence el ${escapeHtml(expires)}.</p>
    `.trim();

    return this.send({ to: params.to, subject, text, html });
  }
}
