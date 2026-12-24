# Feature: Products

> **status:** `current`  
> **owner:** inventario  
> **last-verified:** 2026-12-23  
> **code:** `backend/src/modules/products/` · `frontend/src/features/products/`

Contrato del módulo de catálogo. Si el código y esta spec divergen, **actualizar esta spec en el mismo PR** que cambia el comportamiento.

---

## 1. Purpose / Non-goals

### Purpose

Maestro de productos (SKU/código + nombre + precios multi-moneda + tax/brand/category) para que el POS y el inventario operen sobre un catálogo consistente por organización.

### Non-goals

- No es dueño del movimiento de stock (eso es `stocks` / `batches`).
- No emite ventas ni cobros (eso es `sales` / POS / `pago-movil`).
- No es facturación fiscal SENIAT (fuera de scope — ver product-strategy Later).
- Brands no tienen ítem de nav dedicado; se administran en el hub `/categories` (pestaña Marcas), se crean inline desde el form de producto o vía API `/brands`.

---

## 2. Domain model

### Prisma `Product` (`products`)

| Campo | Tipo | Notas |
|---|---|---|
| `id` | UUID | PK |
| `code` | string | Código / SKU — indexado |
| `name` | string | Nombre visible |
| `price` | Decimal(18,4) | PVP en VES |
| `dollarPrice` | Decimal(18,4)? | PVP en USD |
| `baseCost` | Decimal(18,4)? | Costo base USD |
| `margin` | Float | Default `20` (%) |
| `minStock` | Int | Default `5`. Umbral de stock bajo por producto |
| `totalExistence` | Int | Denormalizado; stock operativo vive en `stocks` |
| `idTax` / `idBrand` / `idCategory` | UUID? | FKs opcionales |
| `observation` / `image` | string? | Metadata |
| `version` | Int | Optimistic locking |
| `available` | Boolean | Default `true` — listados filtran `available: true` |
| `organizationId` | UUID | Tenant — obligatorio |
| `createdAt` / `updatedAt` / `deletedAt` | DateTime | Soft-delete Prisma vía `deletedAt` |

Frontend model: `frontend/src/features/products/models/product.model.ts` (Zod).  
Backend DTO: `CreateProductDto` / `UpdateProductDto`.

---

## 3. Business rules

### Multi-tenancy

- Toda escritura asocia `organizationId` del contexto tenant.
- Lecturas se filtran por organización (Prisma extension + `ContextService`).
- Nunca listar/mutar productos de otra org.

### Pricing (PVP)

Fórmulas canónicas (frontend UI + backend `enrichWithPvp`):

```
PVP_USD = baseCost × (1 + margin / 100)
PVP_VES = PVP_USD × rateBcvUsd   // última ExchangeRateDay de la org
```

| Regla | Comportamiento |
|---|---|
| Si hay `baseCost` + `margin` y **no** se envía `dollarPrice` explícito | Backend calcula `dollarPrice` |
| Si falta `price` y hay `dollarPrice` > 0 | Backend rellena `price` con tasa BCV. Si la tasa es ≤ 0, **no** escribe `price = 0`: en update conserva el `price` existente; en create responde `PRODUCT_003` |
| PVP | Precio **sin IVA**. El IVA se suma en POS (`PVP × pct / 100`). El catálogo muestra IVA a agregar y total con IVA |
| Override manual de PVP USD | UI: toggle `pvpOverride`; envía `dollarPrice` explícito |
| Margen default | `20` |

### Availability vs soft-delete

| Acción | Comportamiento actual |
|---|---|
| `DELETE /api/products/:id` (service `remove`) | Setea `available: false` (desactiva). **No** setea `deletedAt` |
| `prisma.product.delete` (si se usara) | Extension Prisma → `deletedAt = now()` |
| Listados (`findAll`, `findAllWithStock`) | Solo `available: true` (+ `deletedAt: null` vía extension). `includeUnavailable=true` incluye inactivos para el catálogo admin |

Preferir desactivación vía API pública. No hard-delete filas con historial en `sale_details` / `purchase_order_details` / `stocks`.

### Stock

- `GET ?includeStock=true` suma `stocks.existence` → campo `stock` en response.
- El form de alta acepta **existencia inicial** opcional (`initialStock` entero ≥ 0), proveedor y lote. Si es `> 0`, crea el `Stock` en la empresa activa dentro de la misma transacción que el producto y registra `Saldo inicial` en el kardex. Si se omite o es `0`, no crea fila de stock.
- En edición, la existencia es de solo lectura y el drawer enlaza a Inventario (`/stocks?productId=`). Ajustes posteriores, entradas y kardex viven en Inventario.
- `initialBatchId` solo se admite en plan Negocio+ (`assertBatchAssignmentAllowed`).

---

## 4. API contract

Base: `/api/products`  
Plan: lecturas y escrituras `@PlanLevel('basico')`. Alta inline de marcas sigue `@PlanLevel('negocio')`.

| Método | Ruta | Min org level | Notas |
|---|---|---|---|
| `POST` | `/` | manager (60) | Create. Campos opcionales `initialStock`, `initialSupplierId`, `initialBatchId`. Rechaza `code` duplicado entre productos **activos** de la org (`PRODUCT.CODE_EXISTS`, 409). |
| `POST` | `/bulk-import` | manager (60) | Importa hasta 500 filas. `code` vacío genera EAN-13 interno. `duplicateMode`: `skip` (default) u `update` (nombre, precios, minStock). Respuesta `{ created, updated, skipped, errors[] }`. `initialStock > 0` crea Stock en la empresa activa y kardex `Saldo inicial`. Categoría/marca se resuelven por nombre; alta de faltantes solo en plan Negocio+. |
| `GET` | `/generate-barcode` | manager (60) | Genera un EAN-13 interno (`200` + 9 dígitos + control) no usado en `Product.code` de la org. `{ code, format: 'EAN13' }` |
| `GET` | `/` | employee (40) | Paginated; `search` en name/code; cache 5 min si no hay search |
| `GET` | `/?includeStock=true` | employee (40) | Incluye stock agregado |
| `GET` | `/?includeUnavailable=true` | employee (40) | Incluye productos `available: false` (catálogo admin). Default sigue filtrando activos |
| `GET` | `/:id` | employee (40) | UUID |
| `PATCH` | `/:id` | manager (60) | Partial update. Si cambia `code`, misma unicidad de activos que el alta |
| `DELETE` | `/:id` | executive (80) | Soft-deactivate (`available: false`) |

Paginación: `page` default 1, `limit` default 20 (máx según `PaginationQueryDto`).

### Cache

- Key prefix: `products:list:{orgId}:`
- TTL: 300s
- Invalidar en create / update / remove

### Related endpoints (catálogo)

| Recurso | Uso desde Products UI |
|---|---|
| `GET/POST /taxes` | Select de impuesto |
| `GET/POST /brands` | Select + crear marca inline |
| `GET /categories` | Select de categoría |
| `GET` latest exchange rate day | Tasa BCV para PVP VES |

---

## 5. UI flows

| Pieza | Path |
|---|---|
| Page route | `frontend/src/app/(dashboard)/products/page.tsx` |
| Feature page | `components/products-page.tsx` |
| Hook | `hooks/use-products.ts` → `useOptimisticCrud` |
| Service | `services/product.service.ts` (singular) |
| Nav | `navigation.config.ts` → `/products`, `minLevel: 40`, `requiredFeature: 'products'` |

### UX rules

- **No** renderizar `<h1>` — el layout dashboard ya muestra el título.
- Catálogo `/products`: KPI strip + búsqueda/filtros + tabla densa + drawer derecho de alta/edición. Delete: `ConfirmDialog`.
- Inventario (`/stocks`) reutiliza el catálogo para la tabla de existencias y el drawer de ajuste de stock (existencia y mínimo). El alta canónica del producto, con existencia inicial opcional, vive en este módulo.
- Create button: `RoleGuard minLevel={60}` **y** plan `basico`+ (`usePlanLevel('basico')`). CSV export sí. Importar CSV/XLSX: mismo permiso que crear; diálogo de 3 pasos (archivo/plantilla, mapeo + preview, resumen).
- Edit: `hasMinLevel(role, 60)` y plan `basico`+; Delete: `hasMinLevel(role, 80)` y plan `basico`+.
- `Product.code` sigue siendo el código de barras del POS. El drawer ofrece **Generar** (manager 60+) vía `GET /products/generate-barcode` y una vista previa SVG (`EAN13` si el valor es EAN-13 válido; si no, `CODE128`).
- Impresión de etiquetas: visible para quien puede ver `/products` (empleado 40+). Entradas: acción de fila, barra masiva y drawer. Diálogo con formatos térmica 50×25, 58×40 y hoja 3×8.
- Alta inline de marca en el drawer: plan `negocio`+.
- Success: `sileo.success` + i18n `products.{created,updated,deleted}`.
- Validación local: inline `<Alert variant="destructive">`.
- Errores de API: `sileo.error` con copy `apiError.*`. Restricciones `PLAN.*`: `sileo.warning` con copy `plan.*`. Nunca el key crudo ni un banner rojo.
- Strings: keys bajo `products.*` en `es.json` / `en.json` (mantener sync).

### Columns

producto/código · categoría · costo $ · PVP $ / Bs. (tasa BCV viva) · margen · existencia vs `minStock` · disponible

---

## 6. Cross-module

| Módulo | Relación |
|---|---|
| `categories` / `brands` / `taxes` | FK opcionales; brands creables inline |
| `stocks` / `batches` | Existencia y lotes |
| POS / sync (Dexie) | Catálogo offline; `LocalProduct` en sync engine |
| `sales` / `purchase-orders` | Líneas referencian `id_product` |
| `exchange-rates` | Tasa BCV para VES |
| Plan gating | Feature flag `products`; lecturas y escrituras de producto en plan `basico`; alta de marcas en `negocio` |

---

## 7. Definition of Done

- [ ] CRUD cumple RBAC; lecturas y escrituras `@PlanLevel('basico')`
- [ ] Precios siguen fórmulas de §3 (con/sin override)
- [ ] Listados solo productos `available: true` de la org actual
- [ ] Cache invalidado en CUD
- [ ] i18n `es` + `en` sincronizados
- [ ] Unit tests `products.service.spec.ts` verdes
- [ ] E2E `e2e/modules/products/` cubre create → edit → delete
- [ ] Esta spec actualizada si cambió contrato o reglas

---

## 8. Anti-patterns

- No llamar `apiClient` desde componentes para el CRUD principal (usar `productService` / hook). *Nota: el form aún carga taxes/brands/categories vía `apiClient` — deuda; ideal mover a services de esos features.*
- No usar `PUT` — solo `PATCH` para updates.
- No hard-delete de productos con historial.
- No inventar módulo `invoices` para ventas — el dominio de venta es `sales`.
- No asumir path `backend/src/features/` — el backend usa `backend/src/modules/`.

---

*Referencia: [architecture.md](../system/architecture.md) · [database.md](../system/database.md) · [security.md](../system/security.md) · [product-strategy.md](../business/product-strategy.md)*
