# Feature: Subscriptions (pagos y revisión SuperAdmin)

> **status:** `current`  
> **owner:** plataforma  
> **last-verified:** 2026-12-24  
> **code:** `backend/src/modules/subscriptions/` · `frontend/src/features/admin/subscription-payments/` · `frontend/src/features/billing/`

Pagos de suscripción del tenant y cola de revisión de plataforma. Lifecycle de expiración: [subscription-lifecycle.md](../business/subscription-lifecycle.md). Planes: [plan-gating.md](../system/plan-gating.md).

---

## 1. Purpose / Non-goals

### Purpose

El ejecutivo envía un pago (Pago Móvil, efectivo USD o cortesía al 100%). Un `admin`/`master` de plataforma aprueba o rechaza. SuperAdmin consulta el historial completo con filtros. Los códigos de descuento se gestionan en `/admin/discount-codes`.

### Non-goals

- Checkout con tarjeta en esta cola (Stripe vive en `payments`).
- Que el tenant vea pagos de otras organizaciones.

---

## 2. Domain model

`SubscriptionPayment`: `organizationId`, `planId`, `method` (`pago_movil` | `cash_usd` | `courtesy`), `amountUsd` (monto final), `originalAmountUsd`, `discountAmountUsd`, `discountCodeSnapshot`, `billingInterval`, `status` (`pending` | `approved` | `rejected`), datos de pagador, `proofImage`, `reviewedBy`, `reviewedAt`, `notes`.

`DiscountCode` / `DiscountRedemption`: códigos `PERCENTAGE` o `FIXED_USD`, duración `ONCE` | `REPEATING` | `FOREVER`, cupo atómico `reservedCount + redeemedCount`.

---

## 3. Business rules

- Un solo pago `pending` por organización.
- Revisar un pago que ya no está `pending` → `400 SUBSCRIPTION.ALREADY_REVIEWED`.
- Aprobar activa o extiende la suscripción y invalida el cache de plan.
- El historial SuperAdmin ordena por `createdAt` descendente.
- El servidor recalcula el descuento en centavos; nunca confía en montos del cliente.
- Un código al 100% exige `method = courtesy` y sigue en cola de aprobación. El tenant no cancela pagos pendientes.
- Rechazar un pago libera la reserva del código. Aprobar pasa `RESERVED → APPLIED`.
- Códigos `REPEATING`/`FOREVER` se reaplican en renovaciones sin volver a escribirlos, dentro de `durationCycles` o para siempre.

---

## 4. API contract

| Método | Path | RBAC |
|---|---|---|
| GET | `/subscription-payments` | org executive |
| POST | `/subscription-payments` | org executive |
| POST | `/subscription-payments/validate-discount` | org executive |
| GET | `/subscription-payments/active-discount` | org executive |
| GET/POST/PATCH | `/admin/discount-codes` | GET admin+; write master |
| GET | `/admin/discount-codes/:id/redemptions` | platform admin/master |
| GET | `/subscription-payments/admin` | platform admin/master |
| GET | `/subscription-payments/admin/:id/proof` | platform admin/master |
| PATCH | `/subscription-payments/:id/review` | platform admin/master |

`GET /subscription-payments/admin` acepta:

| Query | Valores |
|---|---|
| `status` | `pending` \| `approved` \| `rejected` (también `PENDING` / `all`) |
| `planId` | UUID del plan |
| `planSlug` | `basico` \| `negocio` \| `profesional` (aliases legacy válidos; `empresarial`/`enterprise` siguen aceptados para historial) |
| `dateFrom` / `dateTo` | `YYYY-MM-DD` inclusivo en America/Caracas sobre `createdAt` |
| `search` | nombre/slug de organización o referencia de pago |
| `page` / `limit` | paginación opcional; sin ellos devuelve la lista filtrada completa |

La respuesta incluye plan, organización, revisor, `reviewedAt`, `notes` y `proofImage`.

---

## 5. UI flows

`/admin/subscription-payments`:

- Pestaña **Pendientes**: cola de revisión con badge de conteo, Aprobar/Rechazar.
- Pestaña **Historial**: filtros Estado, Plan, Fecha desde / Fecha hasta y Limpiar filtros. Muestra revisor, fecha de revisión, motivo de rechazo, datos fiscales y descarga del comprobante comercial PDF.
- Si otro admin ya revisó el pago, toast del error de API y recarga de la lista.
- Botones icon-only de tabla usan `TableActionTooltip`.

---

## 6. Cross-module

Aprobar escribe `Organization.planId` / `subscriptionStatus` / `subscriptionExpiresAt`. El comprobante se sirve desde uploads/R2.

---

## 7. Definition of Done

- Filtros de status, plan y rango de fechas cubiertos por tests de servicio.
- UI con pestañas, i18n es/en, toast de doble revisión.

---

## 8. Anti-patterns

- Revisar dos veces el mismo pago.
- Filtrar fechas en UTC medianoche (usar America/Caracas).
- Devolver el código crudo `SUBSCRIPTION.ALREADY_REVIEWED` en la UI.
