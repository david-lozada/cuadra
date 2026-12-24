# Feature: POS

> **status:** `current`  
> **owner:** ventas / caja  
> **last-verified:** 2026-12-24  
> **code:** `frontend/src/features/pos/` · cart `frontend/src/stores/pos-store.ts`  
> **Backend de persistencia:** vía [sync.md](sync.md) → [sales.md](sales.md) (no `POST /sales` directo).

---

## 1. Purpose / Non-goals

### Purpose

Caja rápida offline-first: buscar producto/cliente, armar carrito, estacionar, cobrar — sin depender de internet en el momento de la venta. El stock y las cajas del POS corresponden a la empresa activa (`x-company-id`).

### Non-goals

- No es admin CRUD de catálogo (eso es products/customers).
- No es panel fiscal SENIAT.
- Parked orders y atajos personalizados son **locales** (Dexie), no se sincronizan.

---

## 2. Structure

```
features/pos/
  pos-page.tsx              # shell / hotkeys
  hooks/use-pos.ts
  hooks/use-offline-sale.ts # createSale → Dexie + syncQueue
  models/pos.model.ts
  components/
    product-grid.tsx | product-card.tsx
    cart-panel.tsx | customer-search.tsx | customer-bar.tsx
    payment-modal.tsx | parked-orders.tsx
    sale-history.tsx | receipt-dialog.tsx | pos-toolbar.tsx
    ...
  lib/pos-pricing.ts | lib/pos-checkout.ts
```

Nav: `/pos`, `minLevel: 40`. Hoy **sin** `requiredFeature` en nav (gap vs plan `sales`).

---

## 3. Flows

| Flujo | Comportamiento |
|---|---|
| Buscar producto | Dexie `products` (poblado por `GET /sync/pull`, sin `@PlanLevel`) por name/code; chips de categoría con conteo; grid de cards; ↑↓/Enter; barcode buffer Enter (≥3 chars); `autoFocus`. No usa `GET /products` |
| Catálogo UI | Fast-checkout split: search + barcode cue + chips + product cards (Bs. + $ ref + stock) a la izquierda; carrito fijo a la derecha |
| Carrito | Zustand (`pos-store`); qty ≤ stock; taxes desde Dexie; subtotal / IVA / total |
| Cliente | CustomerSearch en el carrito; quick-add; clear customer hotkey |
| Estacionar | Dexie `parkedOrders` only; resume merge por productId |
| Cobrar | Pills `Pago Móvil` / `Efectivo Bs.` / `Divisas $` / `Punto` → payloads `PaymentMethod` existentes; vuelto en efectivo; `PaymentModal` para mixto/crédito/transferencia → `useOfflineSale.createSale` |
| Historial | `GET /api/sales` (código, cliente, fechas) y fusiona ventas locales aún no sincronizadas en `localDb.sales` |
| Recibo / WhatsApp | Tras el cobro y en el detalle de venta: **Enviar por WhatsApp** (`wa.me`) + copiar enlace. Usa el teléfono del cliente o pide uno inline. El enlace público es `/r/?token=` (query por `output: 'export'`). Si la venta aún no sincronizó, espera el `saleId` del servidor |
| Sync | Auth provider arranca SyncEngine; push cuando hay red |
| API down (deploy) | Cobro sigue (Dexie). Sidebar, tabs, org switcher, logout y abrir/cerrar caja se bloquean en `/pos` hasta `HEAD /api/health` 200. Si el selector de caja está abierto, se cierra para no bloquear el cobro. |
| Cerrar caja | Desde POS, **Cerrar Caja** pide el efectivo contado en **Bolívares (Bs.)** y en **Dólares (USD $)** por separado y muestra el arqueo de ambas monedas (inicial, esperado, contado, diferencia). El efectivo USD no se convierte a Bs. Tras `POST /sessions/:id/close`, `GET /my-active-session` pasa a `null`; el diálogo conserva la sesión cerrada para el resumen y no lee `.cashRegister` sobre `null`. El selector de caja espera a que se cierre el arqueo. |

Un restart del API (deploy) es **el mismo caso que “sin internet”** para caja: el cobro no espera al servidor. Política de ventana y qué sí se corta: [deployment.md](../DevOps/deployment.md) §7.

Detección: `networkStatus` (ping a `/api/health` + interceptor axios). No usar `navigator.onLine` como “API vivo”. UI: `usePosNavLock` — solo en `/pos`.

### Persistencia de venta

```
createSale
  → localDb.sales + stockCache--
  → syncQueue { table: 'sales', operation: 'create' }
  → SyncEngine.push → POST /api/sync/push
  → SalesService.create (ISSUED + stock server + code canónico)
  → el recibo local muestra `L-00001` hasta el sync; luego el historial usa el `code` del servidor
```

### PaymentMethod (int)

`Cash=1`, `PagoMovil=2`, `Transfer=3`, `Card=4`, `Mixed=5`, `Credit=6`, `Cashea=7`

- **Credit:** cliente obligatorio; abre CXC por el saldo no cubierto con otros métodos (ver [accounts-receivable.md](accounts-receivable.md)).
- **Cashea:** se usa en pago mixto. La inicial se cobra con el método real; la línea Cashea cubre el saldo financiado, exige código de orden y **no** abre CXC de cliente (ver [cashea-receivables.md](cashea-receivables.md)).

---

## 4. Keyboard (defaults)

Config: `frontend/src/config/shortcuts.ts` · override Dexie · `useHotkey`.

| Atajo | Acción |
|---|---|
| F1 | Focus product search |
| F2 | Focus customer search |
| F3 | Clear customer |
| F4 | Clear cart |
| F5 | Refresh product grid |
| F8 | Park order |
| F9 | Pay |
| F10 | Undo |
| Esc | Close modal |
| Ctrl+Alt+C | Quick add customer |

Documentar atajos en UI (tooltip/badge). No capturar hotkeys modales mientras el usuario escribe en inputs (excepto Escape).

---

## 5. UI rules

- Plantilla **B — POS** en [UI-UX/patterns.md](../UI-UX/patterns.md). Llena el pane del dashboard **sin scroll de página**; solo scrollean la lista de productos y el carrito.
- Sin `<h1>` propio si está bajo dashboard layout (POS puede ser fullscreen — seguir patrón existente del feature).
- i18n `pos.*` / shortcuts keys.
- Success cobro: feedback en UI + receipt; errores visibles (no tragar).
- API unreachable en `/pos`: deshabilitar nav online-only (sidebar, tabs, org, logout) con tooltip `sync.posNavLocked`. No congelar el cobro.

---

## 6. Cross-module

| Módulo | Relación |
|---|---|
| sync / Dexie | Catálogo pull + sales push |
| sales | Persistencia canónica en servidor |
| products / customers / taxes / exchange-rates | Datos locales |
| cash-register | El cobro exige una sesión `abierta` del cajero (`registerSessionId`). Una caja ocupada por otro cajero muestra **Ocupada** y no se puede abrir. Employee abre y cierra su propia caja desde POS (`GET /cash-registers`, `GET /my-active-session`, `POST /:id/open`, `POST /sessions/:id/close`). La pantalla admin `/cash-registers` es manager+. |
| pago-movil | Método de pago 2 en el ticket de venta. El cobro POS no llama `/pago-movil/transactions`; ese libro es manager+ (`/settings/payments/transactions`). |
| collection methods | Cuentas activas (`GET /payment-accounts?active=true`) para instrucciones de cobro; si el API falla, la caja sigue |

---

## 7. Definition of Done

- [ ] Venta offline encola y sincroniza sin doble cobro indebido (idempotencia / queue)
- [ ] Stock local no permite qty > existencia mostrada
- [ ] Hotkeys no rompen typing en inputs
- [ ] E2E POS: buscar → agregar → cobrar
- [ ] API down en POS: nav online-only bloqueada; cobro local sigue

---

## 8. Anti-patterns

- No hacer `POST /api/sales` desde el cobro del POS (rompería offline-first).
- No asumir plan gating en nav (hoy ausente — no “arreglar” silenciosamente sin producto).
- No sync de parked orders como si fueran ventas.
- No inventar wizard/stepper para el flujo diario de caja.
- No tratar un deploy como “hay que cerrar caja”. El corte es del API; el ticket local no.
- No usar `navigator.onLine === true` como señal de que el backend está vivo (un deploy deja el Wi‑Fi arriba).

---

*Refs: [sync.md](sync.md) · [sales.md](sales.md) · [products.md](products.md) · [deployment.md](../DevOps/deployment.md) · [patterns.md](../UI-UX/patterns.md)*
