# Feature: Collection Methods (Métodos de cobro)

> **status:** `current`  
> **owner:** finanzas / caja  
> **last-verified:** 2026-12-22  
> **code:** `backend/src/modules/payment-accounts/` · `frontend/src/features/settings/payments/`  
> **Related:** [pos.md](pos.md) · [accounts-receivable.md](accounts-receivable.md)

Cuentas y métodos con los que la organización **cobra a sus clientes**. Distinto de Facturación (`/billing`), que paga la suscripción de Cuadra.

---

## 1. Purpose / Non-goals

### Purpose

Permitir varias cuentas de cobro por organización (Pago Móvil, Zelle, transferencias, Binance Pay, otro) y mostrarlas en caja y cobranza.

### Non-goals

- No reemplaza el Pago Móvil de sistema usado en suscripciones.
- No persiste la cuenta receptora en `SalePayment` (el cobro POS sigue registrando método + monto + moneda).
- No elimina `/pago-movil/config`; esos endpoints siguen operativos y se sincronizan con la cuenta `pago_movil` predeterminada.

---

## 2. Domain

Prisma `OrganizationPaymentAccount` (`organization_payment_accounts`):

| Campo | Notas |
|---|---|
| `alias` | Nombre visible |
| `type` | `pago_movil` \| `zelle` \| `transferencia_usd` \| `transferencia_ves` \| `binance_pay` \| `otro` |
| `currency` | `VES` \| `USD` (fija por tipo, salvo `otro`) |
| `details` | JSON validado por tipo |
| `isActive` | default `true` |
| `isDefault` | una predeterminada por `organizationId` + `type` |

Backfill: cada `PagoMovilConfig` existente se copia como cuenta `pago_movil` predeterminada.

---

## 3. API

Base: `/api/payment-accounts` · Plan: ninguno · Tenant scoped

| Method | Path | RBAC |
|---|---|---|
| GET | `/` `?active=true` | employee+ |
| GET | `/:id` | employee+ |
| POST | `/` | manager+ |
| PATCH | `/:id` | manager+ |
| PATCH | `/:id/active` | manager+ |
| POST | `/:id/default` | manager+ |
| DELETE | `/:id` | manager+ (soft delete) |

Compat: `GET/POST/PATCH/DELETE /pago-movil/config` se mantiene y dual-write hacia la cuenta `pago_movil` default.

---

## 4. UI

- Nav Sistema → **Métodos de cobro** (`/settings/payments`), `minLevel: 60`.
- Nav Sistema → **Transacciones** (`/settings/payments/transactions`), `minLevel: 60`. `GET/POST /pago-movil/transactions` exigen manager. El cobro POS registra Pago Móvil en la venta y no usa este libro.
- CRUD con SlideForm, selector de bancos VE para Pago Móvil y Transferencia VES.
- POS y abonos CxC leen `GET /payment-accounts?active=true` y muestran instrucciones. Si el API no responde, el cobro sigue.

i18n: `nav.payments`, `collectionMethods.*`.

---

## 5. DoD

- [x] Multi-cuenta + backfill Pago Móvil
- [x] Endpoints legacy intactos
- [x] POS / CxC muestran cuentas activas
- [x] ES + EN
