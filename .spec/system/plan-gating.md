# Plan Gating — Features por Plan

> **status:** `current` · last-verified: 2026-12-22  
> **code:** `backend/src/common/decorators/plan-level.decorator.ts` · `plan-level.guard.ts`  
> **Frontend flags:** `frontend/src/lib/feature-flags.ts` · `frontend/src/hooks/use-plan-level.ts` · nav `requiredPlan`

Nombres canónicos de plan en código:

| Plan | Order |
|---|---|
| `basico` (`free`) | 0 |
| `negocio` (`starter`) | 1 |
| `profesional` (`professional`) | 2 |
| `empresarial` (`enterprise`, retirado del catálogo) | 3 |

El catálogo activo ofrece solo **Básico**, **Negocio** y **Profesional**. `empresarial` permanece en `PLAN_ORDER` para que filas legacy no rompan el ranking; no se ofrece en landing, FAQs ni `/billing`.

---

## 1. Backend `@PlanLevel`

- Guard compara `PLAN_ORDER[org.plan]` ≥ `PLAN_ORDER[required]`.
- Role system `master` bypass.
- Errores: `PLAN.NO_PLAN`, `PLAN.UPGRADE_REQUIRED`, `PLAN.MAX_CASH_REGISTERS_REACHED`.
- Límites de cajas (`Plan.maxCashRegisters`, `null` = ilimitado): Básico 1, Negocio 3, Profesional ilimitado. Se aplican al crear o reactivar una caja. Una org legacy en `empresarial` conserva cajas ilimitadas.

### Controllers (verificado 2026-12-22)

| Min plan | Módulos |
|---|---|
| `basico` | dashboard, POS/sales, cash-register, customers, currencies, accounts-receivable, cashea-receivables, **escrituras** de products y stocks (inventario básico). **Lecturas GET** de brands, categories, taxes, suppliers, purchase-orders, batches, exchange-rates y companies (recibos / retención / BCV / selector) |
| `negocio` | **escrituras** de brands, categories, taxes, suppliers, purchase-orders y batches; exchange-rates writes; reports de plantillas fijas; accounts-payable. Asignar un lote (`idBatch`) a una fila de stock también exige Negocio |
| `profesional` | reports dinámicos (`/reports/dynamic/*`, `/reports/saved`); companies writes (multiempresa); pago-movil transactions; assistant (`POST /assistant/messages`, `GET /assistant/thread`). `GET /assistant/status` no lleva `@PlanLevel` |
| `empresarial` (legacy) | mismo alcance de módulos que Profesional; no se ofrece como plan seleccionable |
| *(none)* | sync, auth, users, uploads, admin/*, payments, subscriptions, health, bootstrap, pago-movil config, payment-accounts, `GET /public/receipts/:token` |

**Gap:** POS crea ventas vía `/sync/push`, y **sync no tiene `@PlanLevel`**, así que el create de sales puede no exigir `professional` en el path de caja. Cualquier cambio de gating debe considerar sync + sales juntos.

Las lecturas GET de catálogos hermanos (brands, categories, taxes, suppliers, purchase-orders, batches, exchange-rates) usan `@PlanLevel('basico')` en el handler para sobreescribir el `@PlanLevel` del controller. Products y stocks quedan en `basico` también para escrituras. Un 403 en una query secundaria (p. ej. categorías) no debe vaciar `/products` ni `/stocks`. En `/accounts-receivable` (Plan Básico o rol `employee`) el frontend no dispara `GET /accounts-payable`; un 403 de CXP no debe mostrar `Error al cargar CXC`.

---

## 2. Frontend feature flags

Type `FeatureFlag` incluye: `basic_auth`, `multi_currency`, `basic_reports`, `advanced_reports`, `suppliers`, `customers`, `products`, `export`, `api_access`, `audit_log`, `purchase_orders`, `sales`, `inventory`, `multiple_orgs`, `white_label`, `priority_support`.

Nav oculta módulos que el plan no incluye (`requiredPlan` + bypass `master`):

- Básico: oculta Lotes, Tasas, Reportes, Empresas, Preguntar y Transacciones. Pedidos y Proveedores quedan visibles en solo lectura.
- Negocio: muestra Lotes, Tasas y Reportes (plantillas fijas) a manager+. Oculta Empresas, Preguntar y Transacciones.
- Profesional: todos los módulos según rol. Preguntar queda en manager+; un employee no lo ve ni en ⌘K. Una org legacy en Empresarial conserva el mismo acceso.

Rutas directas plan-gated renderizan `PlanUpgradeScreen`. El CTA a `/billing` solo aparece para executive+; employee y manager ven un mensaje para contactar al ejecutivo o dueño.

`useFeature()` existe; adopción en UI aún parcial.

`usePlanLevel(required)` / `hasPlanLevel(planName, required)` comparan `currentOrg.plan.name` contra `PLAN_ORDER`, con el mismo bypass de sistema `master` que el guard. En `/products` y `/stocks`, crear/editar productos e inventario básico está disponible desde `basico` si el rol alcanza. En catálogos hermanos (categorías, marcas, impuestos) los controles de escritura (`negocio`+) no se renderizan si el plan no alcanza. CSV export del catálogo sigue disponible en `basico`. Los controles de lotes en el ajuste de stock y el alta inline de marcas desde el form de producto siguen en `negocio`.

Si una llamada plan-gated igual responde `PLAN.*`, el frontend traduce el código a copy en español y lo muestra con `sileo.warning` (nunca el key crudo ni un banner/toast de error). El resto de códigos de API (`AUTH.*`, `USER.*`, `SALE_001`, …) se traducen con `apiError.*` y se muestran con `sileo.error`.

---

## 3. Subscription lifecycle

Estados y cron: ver [subscription-lifecycle.md](../business/subscription-lifecycle.md).  
Al degradar plan, features deben dejar de pasar el guard; datos de la org **no** se borran.

---

## 4. Anti-patterns

- Documentar planes Free/Pro/Business como si fueran slugs de código.
- Añadir `@PlanLevel` en un controller sin actualizar esta tabla.
- Asumir que nav `requiredFeature` = backend PlanLevel (son capas distintas).

---

*Refs: [multi-tenancy.md](multi-tenancy.md) · [sales.md](../features/sales.md) · [sync.md](../features/sync.md) · [go-to-market.md](../business/go-to-market.md)*
