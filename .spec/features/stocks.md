# Feature: Stocks / Kardex

> **status:** `current`  
> **owner:** inventario  
> **last-verified:** 2026-12-23  
> **code:** `backend/src/modules/stocks/` · `frontend/src/features/stocks/`

Contrato de existencia y del kardex por producto. Si el código y esta spec divergen, actualizar esta spec en el mismo cambio.

---

## 1. Purpose / Non-goals

### Purpose

Llevar la existencia por fila de stock (producto, proveedor, lote) y un kardex por producto: fecha, documento, entrada, salida y saldo.

### Non-goals

- No valúa inventario (sin costo unitario, promedio ponderado ni FIFO de costo).
- No reconstruye ventas anteriores al kardex. Esas ventas no tienen lote asignado.
- No es libro de inventario fiscal.

---

## 2. Domain model

### `Stock` (`stocks`)

Existencia operativa de un producto. `products.totalExistence` es la suma org-wide de las filas no eliminadas. Cada fila puede llevar `companyId` (nullable) para inventario por empresa; el catálogo de productos y lotes sigue siendo de la organización. Listados de stock, kardex, existencia visible en productos/POS y alertas usan la empresa activa.

### `StockDet` (`stock_details`) — kardex

| Campo | Notas |
|---|---|
| `type` | `1` entrada, `2` salida. La cantidad es siempre positiva. |
| `quantity` | Unidades del movimiento |
| `referenceType` | `sale` \| `purchase_order` \| `stock` |
| `referenceId` | Id del documento |
| `balanceAfter` | `products.totalExistence` después de este movimiento |
| `observation` | Texto libre (venta, pedido, ajuste, saldo inicial) |

Filas anteriores al kardex pueden tener `balanceAfter` nulo. La pantalla y el reporte `stock_movements` las omiten.

---

## 3. Business rules

1. Toda cambio de `existence` pasa por `recordMovement` en la misma transacción: actualiza la fila, recalcula `totalExistence` y agrega el `StockDet`.
2. Una venta descuenta la fila más antigua (`createdAt`, luego `id`) que tenga existencia y `available: true`. Si no alcanza, continúa con la siguiente. Cada fila tocada genera una salida. Filas desactivadas no son vendibles.
3. Si la existencia del producto no cubre la venta, `SALE_005` y la transacción no deja movimientos.
4. Eliminar un borrador, o anular una venta emitida, escribe entradas sobre las mismas filas que la salida. No borra la salida. La anulación usa la observación «Devolución por anulación»; el borrado, «Devolución por venta eliminada». Si la venta es anterior al kardex, la entrada va a la fila más antigua.
5. Recibir un pedido escribe una entrada en la fila de ese producto y proveedor.
6. Crear o editar existencia a mano escribe el delta como entrada o salida (`referenceType = stock`). El ajuste lee y bloquea las filas del producto (`SELECT … FOR UPDATE`, orden `created_at, id`) dentro de la transacción. Existencia negativa → `STOCK_001`. Postgres exige `CHECK (existence >= 0)`. Desactivar la fila no mueve existencia, pero esa fila deja de sumar a la existencia vendible.
7. Al desplegar el kardex, cada fila con existencia distinta de cero recibe un saldo inicial. El saldo corre en el orden de creación de esas filas.
8. Recibir un pedido bloquea las filas de stock del producto (`FOR UPDATE`) antes de escribir la entrada y el kardex.

---

## 4. API

Plan: lecturas y escrituras de inventario básico `@PlanLevel('basico')`. Asignar `idBatch` exige plan `negocio`. Lectura: `@MinOrgLevel(employee)`. Escritura de stock: manager. Baja: executive. Un fallo de `GET /categories` o de la tasa BCV no debe ocultar la tabla de inventario.

| Método | Ruta | Notas |
|---|---|---|
| `GET` | `/stocks/kardex` | `productId` (UUID), `page`, `limit` (máx. 100). Orden cronológico ascendente. |
| `POST` | `/stocks/adjust` | `productId`, `newQuantity` o `delta`, `observation` (motivo). Ajusta la existencia de la empresa activa en una transacción y escribe el kardex. |
| `PATCH` | `/stocks/:id` | Edita una entrada: `existence`, `idSupplier`, `idBatch`, `available`. `idSupplier` e `idBatch` aceptan UUID, `null` (Ninguno / limpiar) u omitirse. Cadena vacía se trata como `null`. `available` es booleano y, si cambia, recalcula `products.totalExistence`. Asignar un UUID de lote exige plan `negocio`. |

---

## 5. UI

Inventario (`/stocks`) lista productos (no filas de stock): KPIs, chips de estado (`Todo`, `Stock bajo`, `Agotados`, `Disponibles`), tabla con nivel de stock y panel derecho de edición rápida. Click en una fila abre el panel sin perder el contexto de la tabla.

- Stock bajo: `stock > 0` y `stock <= minStock` (default `5`).
- Agotado: `stock <= 0`.
- Disponible: `stock > minStock`.
- El alta de producto vive solo en Productos (`/products`). El form de catálogo acepta existencia inicial opcional (`initialStock`, proveedor y lote). Si `initialStock > 0`, el backend crea la fila de `Stock` en la empresa activa, actualiza `totalExistence` y registra el kardex con observación `Saldo inicial`.
- Inventario (`/stocks`) no crea productos. El vacío sin catálogo enlaza a `/products`.
- El panel de inventario es un ajuste de existencia: edita stock y `minStock`, pide un motivo para el kardex y muestra nombre, categoría y precios en solo lectura, con enlace **Editar en Productos**. El ajuste usa `POST /stocks/adjust` (atómico, empresa activa). El kardex del producto vive en la pestaña Historial.
- Alta/edición/baja de entradas de stock se conserva en **Registrar entrada**, también desde plan `basico`. El selector de lote permanece en plan `negocio`.

El reporte Movimientos de Inventario lee las mismas filas con `balance_after`.

---

## 6. Cross-module

| Módulo | Relación |
|---|---|
| sales | Salida al crear, entrada al eliminar un borrador o al anular una emitida. Ver [sales.md](sales.md) |
| purchase-orders | Entrada al recibir |
| sync | El chequeo de oversold suma la existencia del producto |
| reports | `stock_movements` |

---

## 7. Definition of Done

- [ ] Venta, recepción, ajuste y borrado de venta dejan `StockDet` con `balanceAfter` igual a `totalExistence`
- [ ] Una venta no descuenta filas hermanas que no necesita
- [ ] `SALE_005` no deja movimientos parciales
- [ ] Tests en `stock-movement.spec.ts`
- [ ] Esta spec actualizada si cambia el contrato

---

## 8. Anti-patterns

- Descontar todas las filas del producto por la cantidad vendida.
- Borrar la salida del kardex al eliminar la venta.
- Guardar un segundo libro de movimientos fuera de `stock_details`.
