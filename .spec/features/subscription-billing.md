# Feature: Subscription billing receipts (Comprobante comercial)

> **status:** `current`  
> **owner:** billing / plataforma  
> **last-verified:** 2026-12-23  
> **code:** `backend/src/modules/subscriptions/` · `frontend/src/features/billing/` · `frontend/src/features/admin/subscription-payments/`  
> **Related:** [subscription-lifecycle.md](../business/subscription-lifecycle.md)

Comprobantes comerciales de pago de suscripción (Phase 1). No son facturas fiscales SENIAT.

---

## 1. Purpose / Non-goals

### Purpose

Emitir un **Comprobante Comercial / Recibo de Suscripción** (`documentType: COMMERCIAL_RECEIPT`) cuando un SuperAdmin aprueba un `SubscriptionPayment`, con numeración secuencial de plataforma, snapshot fiscal de emisor y cliente, PDF descargable y adjunto en el correo de aprobación.

### Non-goals

- No fabrica números de control fiscal SENIAT ni declara validez fiscal.
- No integra impresora fiscal ni imprenta digital (Phase 2: `SENIAT_FISCAL_INVOICE`).
- El PDF se genera bajo demanda con `pdf-lib` (sin Chromium) para Render Free.

---

## 2. Domain

| Modelo | Notas |
|---|---|
| `Organization.fiscalName` `taxId` `fiscalAddress` `billingEmail` | Nullable. El ejecutivo los edita en `/billing`. |
| `PlatformCounter` | Contador atómico global. Clave `subscription_invoice:{year}`. |
| `SubscriptionInvoice` | 1:1 con `SubscriptionPayment`. Snapshot de emisor/cliente al emitir. |
| Numeración | `CUAD-{YYYY}-{######}` |
| `fiscalControlNumber`, `taxRateBps`, `taxableBaseCents` | Nullable, reservados para Phase 2. |
| `taxCents` | `0` en el comprobante comercial. |
| `discountCents` `discountCode` | Snapshot del descuento al emitir. `subtotalCents` es el precio original; `totalCents` es lo cobrado. |

Emisor: `BILLING_ISSUER_NAME`, `BILLING_ISSUER_TAX_ID`, `BILLING_ISSUER_ADDRESS`, `BILLING_ISSUER_EMAIL`.

Leyenda PDF: *Comprobante comercial de pago de suscripción — Documento no fiscal*.

---

## 3. API

| Method | Path | RBAC |
|---|---|---|
| GET/PATCH | `/subscription-payments/fiscal-profile` | executive |
| GET | `/subscription-invoices/:id/pdf` | executive, tenant-scoped |
| GET | `/subscription-invoices/admin/:id/pdf` | platform admin |
| PATCH | `/subscription-payments/:id/review` | platform admin; al aprobar emite el comprobante de forma idempotente |

El historial de pagos incluye `invoice { id, invoiceNumber, status, documentType, issuedAt }`. SuperAdmin ve también los datos fiscales actuales de la organización.

---

## 4. UI

- `/billing`: tarjeta **Datos fiscales de facturación** y botón **Descargar comprobante (PDF)** en pagos aprobados.
- `/admin/subscription-payments`: número de comprobante + icono de descarga con `TableActionTooltip`.
- SuperAdmin organizaciones: datos fiscales visibles en el diálogo de miembros.

---

## 5. Invariants

- Un pago aprobado tiene a lo sumo un comprobante (`subscriptionPaymentId` unique).
- Reemitir no incrementa el contador.
- Un tenant no descarga el PDF de otra organización (404).
- El fallo de correo o de PDF no revierte la aprobación.
- Editar datos fiscales después no altera comprobantes ya emitidos.
