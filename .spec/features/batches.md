# Feature: Batches / Lotes

> **status:** `current`  
> **owner:** inventario  
> **last-verified:** 2026-12-23  
> **code:** `backend/src/modules/batches/` · `frontend/src/features/batches/`

Catálogo de lotes de inventario. Un lote identifica un ingreso de mercancía y puede llevar la factura de compra.

---

## 1. Purpose / Non-goals

### Purpose

Registrar lotes por organización con código, descripción y, de forma opcional, proveedor y datos de la factura de compra (número, número de control, fecha).

### Non-goals

- No es el libro de compras SENIAT.
- No valúa inventario por sí solo; el costo vive en el pedido o en `products.base_cost`.
- No asigna el lote a una fila de stock (eso es `stocks`).

---

## 2. Domain model

### Prisma `Batch` (`batches`)

| Campo | Tipo | Notas |
|---|---|---|
| `code` | string | Código del lote |
| `description` | string? | Texto libre |
| `invoiceNumber` | VARCHAR(80)? | Número de factura de compra |
| `invoiceControlNumber` | VARCHAR(80)? | Número de control fiscal |
| `invoiceDate` | DATE? | Fecha calendario de la factura; se serializa `YYYY-MM-DD` |
| `supplierId` | UUID? | FK a `Supplier`, `onDelete: SetNull` |

---

## 3. Business rules

1. Los cuatro campos de compra son opcionales. En edición, `null` o cadena vacía los limpia.
2. Si `supplierId` viene informado, el proveedor debe existir en la misma organización, no estar soft-deleted y estar `available`. Si no, `BATCH_001` (400).
3. Archivar o borrar un proveedor deja `supplier_id` en null; el lote no se rompe.
4. La búsqueda de listado cubre código, número de factura, número de control y nombre del proveedor.

---

## 4. API

Plan: lecturas `@PlanLevel('basico')`; escrituras `@PlanLevel('negocio')`.  
RBAC: employee lee; manager escribe; executive da de baja.

| Método | Ruta | Notas |
|---|---|---|
| `GET` | `/batches` | Lista paginada; incluye `supplier: { id, companyName }` |
| `GET` | `/batches/:id` | Detalle con los mismos campos |
| `POST` | `/batches` | Crea con campos opcionales |
| `PATCH` | `/batches/:id` | Actualiza o limpia campos opcionales |

---

## 5. UI

Nav Catálogo → Lotes, `minLevel: 60`. `/batches` usa el modal de referencia. Alta y edición muestran Proveedor (selector con “Sin proveedor”), Número de factura, Número de control y Fecha de factura. La tabla muestra columnas Proveedor y Factura. Las lecturas `GET /batches` siguen en employee para POS e inventario.

---

## 6. Cross-module

| Módulo | Relación |
|---|---|
| stocks | Una fila de stock puede apuntar a un lote (`idBatch`) |
| suppliers | Proveedor opcional del lote |
| reports | `purchases_by_batch` lee lotes, stock y kardex |

---

## 7. Definition of Done

- [ ] Alta, edición y limpieza de los cuatro campos
- [ ] `BATCH_001` si el proveedor es inválido o de otra org
- [ ] Tests de servicio y de página
- [ ] Esta spec actualizada si cambia el contrato
