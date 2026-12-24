# Feature: Accounts Receivable (CXC)

> **status:** `current`  
> **owner:** cobranza / ventas  
> **last-verified:** 2026-08-08  
> **code:** `backend/src/modules/accounts-receivable/` · `frontend/src/features/accounts-receivable/`  
> **Related:** [pos.md](pos.md) · [sales.md](sales.md) · [accounts-payable.md](accounts-payable.md)

Cobranza de ventas a crédito (fiado) en Venezuela.

---

## 1. Purpose / Non-goals

### Purpose

Abrir CXC al vender a crédito, listar saldos, registrar abonos (`credit` += monto). Balance = `amount - credit`.

### Non-goals

- No ledger de abonos (v1 solo incrementa `credit`).
- No límites de crédito por cliente, intereses ni cuotas.
- No crear CXC manual sin venta.

---

## 2. Domain

Prisma `AccountsReceivable`: `idSale`, `amount`, `credit`, `issueDate`, `dueDate` (default +30d), `status` (0 open / 1 paid), `organizationId`.

Creación: `SalesService.create` cuando unpaid = `sale.amount - sum(non-credit payments)` > 0 (incluye `PaymentMethod.Credit = 6`).

---

## 3. API

Base: `/api/accounts-receivable`  
Plan: `basico` · RBAC: employee+

| Method | Path | Notes |
|---|---|---|
| GET | `/` | Paginated; filters `status=open\|paid\|overdue` |
| GET | `/:id` | Detail + customer/sale |
| POST | `/:id/payments` | `{ amount }` → increment `credit`; paid when balance ≤ 0 |

---

## 4. UI

Nav Ventas → CXC. Workspace de finanzas (aging, flujo, tabla accionable, export PDF/Excel/CSV) + diálogo de abono. El abono CxC muestra las cuentas de cobro activas de la organización. En filas pendientes/vencidas y en el diálogo de abono hay **Recordar por WhatsApp**: mensaje con cliente, tienda, referencia, saldo USD y Bs a tasa BCV, vencimiento y Pago Móvil de la org si está configurado. Si falta el teléfono, pide uno inline y abre `wa.me`. Employee 40+ en plan Básico+. Tabs hacia `/accounts-payable`. Manager 60+ ve la pestaña **Por liquidar Cashea** (órdenes Cashea, no CXC de cliente). i18n `accountsReceivable.*`, `finances.*` y `casheaReceivables.*`.

En Plan Básico, o cuando el rol es `employee` (40), el workspace **no** llama `GET /accounts-payable` (`@PlanLevel('negocio')` y `@MinOrgLevel(manager)`). El error de esa query secundaria no debe pintar `Error al cargar CXC`. Sin CXP en el plan o en el rol se ocultan el chip de contraparte, la pestaña CxP y la serie CxP del flujo; la tabla, aging y totales de CXC siguen visibles. `GET /exchange-rates/latest` y `GET /suppliers` son lecturas `basico` y no bloquean CXC.

---

## 5. DoD

- [x] Spec  
- [x] Credit sale creates AR  
- [x] List + abono  
- [x] Dashboard CXC reflects open balances  
