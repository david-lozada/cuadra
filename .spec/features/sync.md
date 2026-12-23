# Feature: Sync / Offline

> **status:** `current`  
> **owner:** plataforma  
> **last-verified:** 2026-12-18  
> **code:** `backend/src/modules/sync/` · `frontend/src/lib/sync/` · `frontend/src/features/sync/`

Contrato offline-first (Dexie + push/pull). Diferenciador de producto — no reinventar.

---

## 1. Purpose / Non-goals

### Purpose

Mantener catálogo usable sin red y subir ventas creadas en caja cuando vuelve la conectividad; exponer conflictos (ej. oversold).

### Non-goals

- No es CRDT genérico multi-master.
- Resolve de conflictos hoy es **metadata** (marca estado); no reescribe filas automáticamente.
- Parked orders / shortcut bindings: **solo locales**.

---

## 2. Backend API

Base: `/api/sync`  
RBAC: pull/push/health `@MinOrgLevel(employee)`; conflictos `@MinOrgLevel(manager)`  
Throttle: 120/min  
**Sin** `@PlanLevel` (accesible si hay sesión org) — implica que create de sales vía sync **no** pasa por `@PlanLevel('professional')` del controller de sales (gap de gating documentado).

| Método | Ruta | Comportamiento |
|---|---|---|
| `GET` | `/pull?since=` | Delta pull, batch 500; cursor avanza si `!hasMore`. Employee+ |
| `POST` | `/push` | Aplica mutaciones encoladas. Employee+ |
| `GET` | `/conflicts` | Lista pendientes. Manager+ |
| `PATCH` | `/conflicts/:id/resolve` | Set status + `resolvedAt` only. Manager+ |
| `HEAD` | `/health` | 200 |

`pull`, `push`, `conflicts` y `conflicts/:id/resolve` exigen contexto de organización. Sin `orgId` responden `400` con código `SYNC_001` (`sync.error.noOrganization`). No es un `500`.

### Pull entities

`products` (+ stock de la empresa activa), `customers`, `exchangeRates`, `exchangeRateDays`, `suppliers`, `companies`, `taxes`, `brands`, `categories`, `cashRegisters` (de la empresa activa). Al cambiar de empresa el cliente re-sincroniza productos y cajas.

### Push rules

- Implementado de verdad: `table === 'sales' && operation === 'create'`.
- Si stock insuficiente vs ventas desde `localTimestamp` → conflicto `oversold` (`SyncConflict` pending); no crea venta.
- Si OK → `SalesService.create(...)` con **payments** mapeados desde el payload Dexie, `clientMutationId` y emisión inmediata (`ISSUED`). El payload debe traer `registerSessionId` de una sesión abierta válida; si falta o no es válida → `SALE_008`.
- El pre-check de oversold usa el stock actual (ya descuenta ventas confirmadas). No se resta otra vez `sales since localTimestamp`. `SALE_005` de `create` se registra como conflicto `oversold`.
- La respuesta incluye `results[]` por mutación, keyed por `clientMutationId` (también `accepted` / `conflicts` / `errors` para clientes viejos).
- Otras tablas en push: accept no-op (no mutan servidor).

Sale create puede abrir CXC si hay saldo a crédito ([accounts-receivable.md](accounts-receivable.md)).

---

## 3. Frontend Dexie

DB versioned in `frontend/src/lib/sync/db.ts` (v10+). Tables include:

`products`, `customers`, `sales`, `stockCache`, `syncQueue`, `syncMetadata`, `suppliers`, `companies`, `taxes`, `brands`, `categories`, `cashRegisters`, `exchangeRates`, `exchangeRateDays`, `parkedOrders`, `shortcutBindings`.

### Engine

- Leader election via `BroadcastChannel`
- Pull / push loop; retries max 5; backoff ~15–30s
- Started from the auth provider only when the access token includes `orgId` (single-org login, restored session, or immediately after `select-org`). Multi-org login stays on the org picker and must not pull or push.
- On `networkStatus` back online → `forceSync()` (pull + push queued sales)
- Visibility regain → pull + push if tab is leader
- `networkStatus` pings `HEAD /api/health` (10s online / 3s offline); `navigator.online` solo dispara un ping, no marca el API como vivo. Axios network/502/503/504 → offline inmediato.

Un deploy que tumba el API es el mismo camino que offline: la cola no se descarta; reintenta al volver. Confirmar post-deploy que la cola se vacía. Conflictos `oversold` pendientes son stock, no fallo de deploy. Ventana y SW: [deployment.md](../DevOps/deployment.md) §7.

### Offline session resume (refresh without network)

If `GET /auth/me` fails with a **network-like** error (not 401/403) and `user` + `currentOrg` exist in localStorage:

1. Keep tokens; restore user + org snapshot.
2. If PIN exists in Dexie → show PIN unlock; otherwise continue soft-offline.
3. Start SyncEngine so the queue can push when connectivity returns.

Do **not** wipe the session on network failure alone (including failed token refresh during a deploy) — that strands cashiers on `/login` while Dexie still has catalog and pending sales.

---

## 4. Invariants

1. Ventas de caja se crean primero en Dexie + queue; el servidor es eventual.
2. Conflictos oversold no deben crear stock negativo silencioso en server.
3. Pull es por org (tenant context).
4. Resolve no implica “aceptar datos locales” automáticamente — solo status.
5. Cambio de contrato de `push` / `pull` / payload de sale = expand/contract. Backend dual-accept primero; frontend después; quitar el shape viejo al final. No el mismo release de día que una migración no-additive ([database.md](../system/database.md) §4, [api-conventions.md](../system/api-conventions.md) §5).

---

## 5. UI

- Conflictos: `features/sync` / settings sync conflicts (`minLevel` manager en nav).
- Empty / error states según [patterns.md](../UI-UX/patterns.md).
- POS en `/pos` con API down: lock de nav online-only ([pos.md](pos.md)); cobro no se congela.

---

## 6. Definition of Done

- [ ] Pull idempotente por cursor
- [ ] Push sales create + oversold conflict path testeado
- [ ] Multi-tab: un leader
- [ ] Spec actualizada si se añaden tablas al push

---

## 7. Anti-patterns

- No llamar APIs REST de catálogo como única fuente en POS online (rompería parity offline).
- No tratar `resolve` como merge de datos sin implementar merge.
- No encolar updates genéricos esperando que el server los aplique (hoy no-op).
- No documentar sync como “todo el dominio bidireccional”.
- No cambiar el shape de `push` y el schema de sales en el mismo deploy de día.

---

*Refs: [pos.md](pos.md) · [sales.md](sales.md) · [multi-tenancy.md](../system/multi-tenancy.md) · [deployment.md](../DevOps/deployment.md)*
