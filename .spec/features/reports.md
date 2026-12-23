# Feature: Reports

> **status:** `current`  
> **owner:** analytics / contabilidad de gestión  
> **last-verified:** 2026-12-22  
> **code:** `backend/src/modules/reports/` · `frontend/src/features/reports/`  
> **Design histórico:** [plans/reports-module-design.md](../plans/reports-module-design.md) (`done` engine; backlog fiscal abajo)

Contrato del módulo de reportes + backlog priorizado para lo que un **contador / dueño en Venezuela** necesita.  
Cuadra es **POS + gestión**, no máquina fiscal SENIAT — los libros fiscales formales son Later salvo que se decida ampliar scope.

---

## 1. Purpose / Non-goals

### Purpose

Generar reportes parametrizados, persistir resultados (`generated_reports`), visualizarlos e imprimirlos (`window.print()` MVP), para gerencia y apoyo al contador.

### Non-goals (hoy)

- No sustituye Portal SENIAT / Forma 30.
- No es libro de ventas/compras con validez formal (faltan nº control, correlativos fiscales, etc.).
- No es contabilidad de partida doble (diario/mayor).

---

## 2. Engine (shipped)

| Pieza | Detalle |
|---|---|
| Registry | `report-registry.ts` — un objeto por tipo |
| API | `POST /reports`, `GET /reports`, `GET /reports/types`, `GET /reports/:id`, `DELETE /reports/:id` |
| Dynamic API | `GET /reports/dynamic/catalog`, `POST /reports/dynamic/query`, saved CRUD `GET/POST /reports/saved`, `GET/PATCH/DELETE /reports/saved/:id` |
| Plan | Plantillas fijas `@PlanLevel('negocio')`; constructor dinámico y saved reports `@PlanLevel('profesional')` |
| RBAC | `@MinOrgLevel(employee)` |
| Persistencia | `GeneratedReport` — immutable snapshot; regenerar = nuevo registro |
| PDF | Client `window.print()` |
| Categories UI hoy | `sales`, `inventory` (fiscal/financial en DTO pero sin tipos en registry) |

Raw SQL en registry es excepción documentada (analytics); siempre parametrizado.

El constructor dinámico (`/reports`) consulta fuentes allowlisted (`sales`, `inventory`, `purchase_orders`, `receivables`, `payables`, `cash_registers`, `customers`) con `organization_id` del tenant. La fuente `sales` incluye la métrica `withholding` (`SUM(sales.withholding_amount)`). Las 11 plantillas fijas siguen en `Plantillas · 11`. Definiciones custom se persisten en `saved_reports`.

---

## 3. Registry — estado actual

| type | category | Status | Audience |
|---|---|---|---|
| `sales_summary` | sales | ✅ Shipped | Dueño / contador gestión |
| `sales_by_customer` | sales | ✅ Shipped | Dueño / cobranza |
| `sales_by_product` | sales | ✅ Shipped | Dueño / inventario |
| `inventory_status` | inventory | ✅ Shipped | Inventario |
| `stock_movements` | inventory | ✅ Shipped | Inventario / auditorías internas. Solo filas con `balance_after` (el kardex). |
| `purchases_by_batch` | inventory | ✅ Shipped | Compras por lote: factura, proveedor, producto, cantidad ingresada y costo. |
| `fiscal_iva` | fiscal | ✅ Shipped | Contador gestión (no libro SENIAT) |
| `fiscal_withholding` | fiscal | ✅ Shipped | Retenciones |
| `fiscal_sales_withholding` | fiscal | ✅ Shipped | Retenciones de IVA en ventas (clientes) |
| `financial_ar` | financial | ✅ Shipped | CxC / aging |
| `financial_ap` | financial | ✅ Shipped | CxP / aging |

### Notas de implementación P0

- `sales_summary`, `sales_by_customer` y `sales_by_product` incluyen `DRAFT` e `ISSUED` (y filas legacy con `status` nulo). Excluyen `ANNULLED`. El POS sigue cobrando en borrador, así que el resumen del día no se vacía hasta que alguien emite.
- `fiscal_iva` cuenta solo `ISSUED`. `DRAFT` y `ANNULLED` quedan fuera.
- Filtros de fecha de plantillas fijas usan días calendario `America/Caracas` semiabiertos: inicio `00:00` Caracas, fin exclusivo el día siguiente. `fiscal_iva` suma `sale_details.tax_amount` y, si la línea no tiene impuesto persistido, cae al `sales.total_tax` de cabecera.
- Categorías UI: sales, inventory, fiscal, financial.
- `purchases_by_batch` agrupa filas de stock con lote. Cantidad = entradas de kardex (`type = 1`); si no hay kardex, usa `stocks.existence`. Costo = `purchase_order_details.unit_price` si la fila está ligada a un pedido; si no, `products.base_cost`. Fecha del filtro: `batches.invoice_date` o, si falta, el día Caracas de `stocks.created_at`. Filtros opcionales: rango, búsqueda, `supplierId`, `companyId`.
- `fiscal_sales_withholding` lista ventas `DRAFT`/`ISSUED` con `withholding_amount` o `withholding_percentage` > 0. Cliente: `customers.first_name`/`last_name` y RIF en `customers.id_card_number`. Neto = `amount + total_tax - withholding_amount`. Filtro de fecha: días Caracas sobre `sales.date`.
- CSV, Excel y PDF (`window.print()`) disponibles en el viewer. La página de reportes incluye una barra de exportación CxC/CxP.

---

## 4. Backlog priorizado (contador Venezuela)

### P0 — Contador de gestión — ✅ Shipped (2026-08-08)

| # | type | category | Status |
|---|---|---|---|
| 1 | `fiscal_iva` | fiscal | ✅ |
| 2 | `fiscal_withholding` | fiscal | ✅ |
| 3 | `financial_ar` | financial | ✅ |
| 4 | `financial_ap` | financial | ✅ |

### Mejoras recomendadas sobre shipped (no nuevos tipos)

| Mejora | Por qué |
|---|---|
| Default rango = **mes calendario** al abrir params | Contador declara por mes (presets ya existen) |
| Excluir DRAFT cuando exista flujo ISSUED | Hecho en `fiscal_iva`. Los reportes operativos de ventas siguen incluyendo DRAFT hasta que el POS emita al cobrar |
| Mostrar **VES + USD** + tasa | Multi-moneda VZLA |
| Header print: RIF org (además del nombre) | Entregable al contador |

### P1 — Operación diaria que el contador pide

| # | type (propuesto) | category | Qué entrega | Fuentes |
|---|---|---|---|---|
| 5 | `sales_by_payment_method` | sales | Totales por Cash / Pago Móvil / Transfer / Card / Mixed | `sales` / `sale_payments` |
| 6 | `cash_register_summary` | sales | Cuadre por sesión de caja | `cash-register` / `register_sessions` + sales |
| 7 | `purchases_received` | financial o inventory | Compras/recepciones del período (precursor libro compras) | `purchase_orders` received |
| 8 | `sales_fx_breakdown` | sales | Ventas VES vs USD + tasa aplicada | `sales`, exchange rates |

### P2 — “Listo para declaración” (SENIAT-grade) — Later

Solo si product-strategy abre facturación fiscal. Requiere identidad documental (nº factura/control), no inventar desde tickets POS.

| # | type (propuesto) | Notas |
|---|---|---|
| 9 | `libro_ventas` | Columnas: fecha, nº doc, RIF/nombre, gravado/exento, alícuota, débito, total, anuladas en 0 |
| 10 | `libro_compras` | Fecha, control, RIF proveedor, base, crédito, total |
| — | Export CSV formal | Totales = lo que iría a Forma 30 |

Marcar estos como `aspirational` hasta existir documento fiscal real.

---

## 5. API / UI rules

- Añadir reporte = **solo** nuevo entry en `reportRegistry` + i18n `es`/`en` + renderer en frontend (no engine nuevo).
- Misma PR: actualizar esta spec (mover fila de backlog → Shipped).
- UI patterns: [patterns.md](../UI-UX/patterns.md) — empty/loading/error; print CSS.
- Resultados vacíos usan `ReportEmptyState` (icono, explicación y pill del período activo) en plantillas fijas y en la tabla dinámica.
- Fechas de filas (`stock_movements`, retenciones, CxC, CxP) se muestran como `dd/MM/yyyy`.
- El viewer de plantillas fijas abre en `SlideForm` más ancho en desktop (`max-w-5xl` / ~1024px) y sigue a pantalla completa en móvil.
- No hardcode strings; keys bajo `reports.*`.
- Categorías en UI: al shippear P0, añadir `fiscal` y `financial` a `reports.categories` en locales.

---

## 6. Cross-module

| Módulo | Relación |
|---|---|
| sales / POS / sync | Ventas; cuidado con DRAFT vs emitidas |
| stocks | `stock_movements` lee el kardex. Ver [stocks.md](stocks.md) |
| taxes | Alícuotas para `fiscal_iva` |
| withholding / POs / suppliers | Retenciones y compras |
| AR / AP | Aging financiero |
| cash-register | Cuadre P1 |
| companies / org | RIF en header de impresión |

---

## 7. Anti-patterns

- Llamar “libro de ventas SENIAT” a un summary sin columnas/control legales.
- Incluir ventas `DRAFT` en totales fiscales sin opción explícita.
- Reportes sin `organization_id` filter.
- Duplicar engine o queries fuera del registry.
- Scope creep fiscal sin decisión en [product-strategy.md](../business/product-strategy.md).

---

## 8. Definition of Done (por tipo nuevo)

- [ ] Entry en `reportRegistry` con query parametrizada + tests o smoke manual
- [ ] i18n es + en (type name/desc + params)
- [ ] Renderer + categoría en UI
- [ ] Preset mes calendario funciona
- [ ] Print legible (header org)
- [ ] Fila movida a ✅ Shipped en §3 de esta spec

---

*Refs: [sales.md](sales.md) · [plan-gating.md](../system/plan-gating.md) · [product-strategy.md](../business/product-strategy.md) · [reports-module-design.md](../plans/reports-module-design.md)*
