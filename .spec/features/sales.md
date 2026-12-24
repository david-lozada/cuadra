# Feature: Sales

> **status:** `current`  
> **owner:** ventas  
> **last-verified:** 2026-12-18  
> **code:** `backend/src/modules/sales/` · statuses in `backend/src/common/types/statuses.ts`  
> **Nota:** El dominio de venta es **`sales`**, no `invoices`.

Contrato del documento de venta. POS **no** llama `POST /sales` directo en el happy path — crea vía sync (ver [pos.md](pos.md), [sync.md](sync.md)).

---

## 1. Purpose / Non-goals

### Purpose

Persistir ventas (líneas, montos VES/USD, cliente, sesión de caja) con control de stock e inmutabilidad post-emisión.

### Non-goals

- No es facturación fiscal SENIAT (Later en product-strategy).
- Anular no emite nota de crédito ni devuelve el dinero cobrado; revierte stock, kardex y CXC.
- UI de caja vive en POS. Emitir y anular se disparan desde el detalle de la venta en el historial del POS.

---

## 2. Domain model

### Prisma `Sale` (`sales`)

| Campo | Notas |
|---|---|
| `id` | UUID |
| `organizationId` | Tenant |
| `idCustomer` | Opcional |
| `code`, `date` | Identificación de negocio. `code` lo asigna el servidor (`00001`…) de forma atómica por organización |
| `clientMutationId` | Idempotencia POS/sync; único por `(organizationId, clientMutationId)` |
| `publicToken` | Token URL-safe nullable y único. Se genera de forma perezosa en el primer `POST /sales/:id/share-token`. Las ventas existentes no requieren backfill |
| `amount` / `amountUsd` | Totales |
| `exchangeRate` (+ refs) | Multi-moneda |
| `totalTax` / withholding fields | Impuestos / retenciones |
| `paymentMethod` | Int? (enum de negocio en POS) |
| `status` | String: `DRAFT` \| `ISSUED` \| `ANNULLED` (default `DRAFT`) |
| `version` | Optimistic locking |
| `registerSessionId` | Caja / cash-register session |
| `deletedAt`, `annulledAt`, `annulmentReason` | Soft-delete de borrador / anulación de emitida |
| Relations | `SalesDet`, `SalePayment`, AR, exchange rates |

### Statuses (`SALE_STATUS_META`)

| Status | Mutable | Financiero |
|---|---|---|
| `DRAFT` | Sí | No |
| `ISSUED` | No | Sí |
| `ANNULLED` | No | Sí |

---

## 3. Business rules

1. **Create** ignora `status` del DTO. `POST /sales` sin `registerSessionId` persiste `DRAFT` (factura manual). El cobro POS / `POST /sync/push` y cualquier create con `registerSessionId` persisten `ISSUED` para que el cierre de caja cuente el efectivo. `POST /sales/:id/issue` sigue emitiendo borradores manuales. Si llega `clientMutationId` y ya existe esa venta en la org, se devuelve la original sin volver a descontar stock. El servidor asigna el `code` canónico; el `code` del cliente es opcional. El cobro POS / `POST /sync/push` exige `registerSessionId`. Si `registerSessionId` viene, la sesión debe existir, ser de la misma org, de la empresa activa cuando aplica, estar `abierta` y pertenecer al cajero (o a un manager/executive de la org) (`SALE_008`). El servidor recalcula subtotales, IVA de línea, `amount`, `totalTax` y retención; persiste `taxName`/`taxPercentage`/`taxAmount`/`taxAmountUsd` y el costo unitario `unitCostUsd` del producto. Totales adulterados → `SALE_007`.
2. Create descuenta la fila de stock más antigua del producto (y la siguiente si no alcanza), escribe una salida de kardex por fila y recalcula `product.totalExistence`. Si no hay existencia, `SALE_005` y no quedan movimientos. Ver [stocks.md](stocks.md).
3. **Issue** (`DRAFT` → `ISSUED`) exige al menos un ítem con cantidad > 0 (`SALE_003` si no). No vuelve a descontar stock ni abre otra CXC: esos efectos ya ocurrieron en create y se conservan. Otro estado, o una carrera que ya cambió el borrador, → `SALE_001`.
4. **Update** solo si `isMutable`; si no → `SALE_001` (`AppException`).
5. Update DTO permite solo campos no financieros: `code`, `date`, `paymentMethod`, `idCustomer` — no items/payments/montos. No cambia `status`.
6. **Delete** solo si el estado es mutable (`DRAFT` o ausente). Escribe entradas de kardex en las mismas filas que la venta descontó, marca `deletedAt` en la CXC de esa venta y soft-delete de la venta. `ISSUED` y `ANNULLED` → `SALE_001` (una emitida se anula, no se borra).
7. **Annul** solo desde `ISSUED`. Motivo obligatorio (trim, 1–500, `SALE_006` si viene vacío). Pasa a `ANNULLED`, guarda `annulledAt` + `annulmentReason`, escribe entradas de kardex («Devolución por anulación») y marca `deletedAt` en la CXC. No hay nota de crédito. Borrador o ya anulada → `SALE_001`.
8. Multi-tenant: siempre scoped por `organizationId`. Con `x-company-id` activo, lecturas y mutaciones de venta quedan scoped a esa empresa (`Sale.companyId`).
9. No hard-delete de ventas con historial.
10. Si al crear hay saldo no pagado en efectivo/transfer/etc. (incl. `PaymentMethod.Credit=6`), se crea `AccountsReceivable` con `amount = unpaid`, `credit = 0`, `dueDate = issue + 30d` (ver [accounts-receivable.md](accounts-receivable.md)). Anular o borrar el borrador cierra esa CXC (`deletedAt`).
11. Una línea `PaymentMethod.Cashea=7` cuenta como cubierta al checkout. Exige `reference` (código de orden, `SALE_012` si falta). No requiere cliente ni crea CXC. Crea `CasheaReceivable` `pending`. Anular o borrar marca esa fila `credit_note`. Ver [cashea-receivables.md](cashea-receivables.md).

### Known gaps (documentar, no inventar)

- DTO tipa `status` como `number` en create; schema usa string — deuda.

---

## 4. API contract

Base: `/api/sales`  
Plan: `@PlanLevel('professional')`  
RBAC: `@MinOrgLevel(employee)` (= 40)  
Throttle create/update/delete: 30/min

| Método | Ruta | Notas |
|---|---|---|
| `POST` | `/` | Create + stock decrement |
| `GET` | `/` | Paginated (`page`, `limit`). Optional `search` (code or customer name), `from`, `to` (ISO dates) |
| `GET` | `/:id` | UUID |
| `POST` | `/:id/share-token` | Genera o reutiliza `publicToken` de una venta `ISSUED`. Employee+. Throttle 30/min |
| `GET` | `/public/receipts/:token` | Público, sin auth. Solo campos de comprobante para el cliente. Token desconocido, venta no emitida o anulada → 404 `SALE_002`. Nunca expone costos, márgenes, IDs internos ni datos privados del cliente |
| `PATCH` | `/:id` | Solo si DRAFT / mutable |
| `POST` | `/:id/issue` | `DRAFT` → `ISSUED`. No mueve stock ni CXC de nuevo. Throttle 30/min |
| `POST` | `/:id/annul` | Body `{ reason }`. `ISSUED` → `ANNULLED`, repone kardex y cierra CXC. Throttle 30/min. `@MinOrgLevel(manager)` |
| `DELETE` | `/:id` | Solo borrador: soft-delete + entrada de kardex + cierra CXC. `@MinOrgLevel(executive)` |

### Error codes

| Code | Significado | Usado |
|---|---|---|
| `SALE_001` | Estado no admite la operación (update, delete, issue o annul) | Sí |
| `SALE_002` | Not found | Sí |
| `SALE_003` | Sin ítems al emitir | Sí |
| `SALE_004` | Crédito sin cliente | Sí |
| `SALE_005` | Existencia insuficiente — la venta no se guarda | Sí |
| `SALE_006` | Anulación sin motivo | Sí |
| `SALE_007` | Totales de línea/cabecera/pago no coinciden con el recálculo | Sí |
| `SALE_008` | `registerSessionId` ausente en cobro POS, cerrado, inexistente, de otra organización/empresa o de otro cajero | Sí |

---

## 5. Cross-module

| Módulo | Relación |
|---|---|
| POS + sync | Creación offline → `POST /sync/push` → `SalesService.create` |
| products / stocks | Descuento, reposición y kardex. Ver [stocks.md](stocks.md) |
| customers | FK opcional |
| cash-register | `registerSessionId` |
| reports / dashboard | Lectura de ventas |

---

## 6. Definition of Done

- [x] Inmutabilidad: update de `ISSUED` lanza `SALE_001`
- [x] `POST /:id/issue` pasa `DRAFT` → `ISSUED` sin un segundo descuento de stock ni otra CXC
- [x] `POST /:id/annul` exige motivo, deja `ANNULLED` y repone stock/kardex/CXC
- [x] Delete de `ISSUED` / `ANNULLED` lanza `SALE_001`; delete de `DRAFT` restaura stock y cierra CXC
- [x] Plan professional + org filter
- [x] Tests `sales.service` / immutability verdes
- [x] Esta spec actualizada si cambia contrato

---

## 7. Anti-patterns

- No inventar módulo / paths `invoices` o códigos `INVOICE_*`.
- No llamar `POST /sales` desde POS como único path — el path canónico de caja es sync push.
- No mutar montos/líneas de ventas no mutables vía `PartialType(CreateSaleDto)`.
- No hard-delete.

---

*Refs: [pos.md](pos.md) · [sync.md](sync.md) · [security.md](../system/security.md) · [architecture.md](../system/architecture.md)*
