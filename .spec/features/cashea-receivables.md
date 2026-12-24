# Feature: Cashea receivables

> **status:** `current`  
> **owner:** ventas / caja  
> **last-verified:** 2026-12-23  
> **code:** `backend/src/modules/cashea-receivables/` · `frontend/src/features/cashea-receivables/`  
> **Related:** [pos.md](pos.md) · [sales.md](sales.md) · [accounts-receivable.md](accounts-receivable.md)

Saldo financiado por Cashea en el cobro mixto del POS. No es CXC de cliente.

---

## 1. Purpose / Non-goals

### Purpose

Registrar el saldo financiado de Cashea al cobrar, conciliar el turno contra el Portal de Aliados y liquidar el neto recibido.

### Non-goals

- No crea `AccountsReceivable` de cliente.
- No exige cliente en la venta.
- Phase 1 no integra el API de Cashea; el cajero captura el código de orden a mano.

---

## 2. Domain

`PaymentMethod.Cashea = 7` vive en líneas de pago mixto. La inicial se cobra con efectivo, Pago Móvil, transferencia o tarjeta. La línea Cashea cubre el saldo financiado y cuenta como cobrado al checkout: la venta queda al 100%.

`SalePayment.reference` guarda el código de orden. `SalePayment.meta` guarda `casheaLevel`, `downPaymentPercent` y `casheaLine`.

`CasheaReceivable` (tabla propia): `orderCode`, `financedAmount`, `currency`, `status` (`pending` | `settled` | `credit_note`). Anular o borrar la venta marca `credit_note`.

---

## 3. API

Base: `/api/cashea-receivables`  
Plan: `basico` · RBAC: manager+ (`@MinOrgLevel(60)`)

| Method | Path | Notes |
|---|---|---|
| GET | `/` | Paginated; filters `status`, `from`, `to`, `search` |
| POST | `/:id/settle` | `{ settledNetAmount, commissionAmount?, notes? }` → `status: settled` |

Cierre de caja: `expectedCash` suma solo efectivo físico en Bs.; `expectedCashUsd` suma solo efectivo físico en USD. La respuesta incluye `casheaSummary` (`totalFinanced`, `count`, `orders[]`).

---

## 4. UI

POS mixto: calculadora por nivel (1: 60%, 2: 50%, 3–6: 40%), % o inicial personalizada, Línea Principal / Cotidiana, código de orden obligatorio.

Cierre de caja: línea **Por liquidar Cashea** y códigos del turno.

CXC: pestaña **Por liquidar Cashea** para manager 60+.

---

## 5. DoD

- [x] Cashea mixto crea `CasheaReceivable` pending sin cliente
- [x] Anular marca `credit_note`
- [x] Cierre de caja no infla efectivo con Cashea
- [x] Manager liquida con neto + comisión
