# Feature: Support access (consent-gated impersonation)

> **status:** `current`  
> **owner:** plataforma  
> **last-verified:** 2026-12-22  
> **code:** `backend/src/modules/support-access/` · `frontend/src/features/support-access/`

Un `master` o `admin` puede entrar a la cuenta de un cliente para dar soporte **solo** si ese cliente autorizó el acceso. El cliente elige la duración, ve el historial y puede revocar en cualquier momento.

---

## 1. Purpose / Non-goals

### Purpose

Dar soporte real sobre la cuenta del cliente sin pedir su contraseña, con consentimiento explícito, caducidad y auditoría.

### Non-goals

- Impersonar sin consentimiento.
- Impersonar a `master`, a uno mismo, o (`admin`) a otro `admin`.
- Cambiar la contraseña o borrar al usuario impersonado.
- Acceso permanente.

---

## 2. Domain model

| Modelo | Campos |
|---|---|
| `SupportAccessGrant` | `userId`, `organizationId`, `grantedByUserId`, `expiresAt`, `revokedAt`, `createdAt` |
| `SupportImpersonationSession` | `grantId`, `adminUserId`, `targetUserId`, `organizationId`, `reason?`, `startedAt`, `endedAt`, `expiresAt` |

Un grant activo es `revokedAt = null` y `expiresAt > now`. Duraciones: `1h`, `4h`, `24h` (máximo 24h).

---

## 3. Business rules

1. El cliente autenticado con organización activa otorga o revoca **su** acceso.
2. Revocar cierra grants activos y termina sesiones de impersonación ligadas.
3. `POST /admin/impersonation/start` exige rol de sistema `master` o `admin` y un grant activo; si no, `403` `SUPPORT_ACCESS.CONSENT_REQUIRED`.
4. El JWT de impersonación dura `min(1h, grant.expiresAt)` y lleva `kind: 'tenant'`, `impersonatedBy` + `impersonationSessionId`.
5. Cada request con `impersonationSessionId` revalida sesión y grant; si caducó o se revocó → `401`.
6. Durante impersonación se bloquean cambio de contraseña, logout que invalidaría tokens del cliente, borrado del usuario y `select-org`.

---

## 4. API

| Método | Ruta | Quién |
|---|---|---|
| `GET` | `/support-access` | Usuario autenticado con org |
| `POST` | `/support-access/grant` | Usuario autenticado con org |
| `POST` | `/support-access/revoke` | Usuario autenticado con org |
| `GET` | `/admin/impersonation/grants` | `admin`/`master` |
| `POST` | `/admin/impersonation/start` | `admin`/`master` |
| `POST` | `/admin/impersonation/stop` | Sesión de impersonación activa |

---

## 5. UI

- `/settings`: tarjeta Soporte / Acceso de soporte.
- `/admin/users`: badge `Soporte autorizado` y botón **Entrar como soporte**.
- `/admin/support`: bandeja de grants activos para iniciar impersonación.
- Banner persistente: *Modo soporte: viendo como [Nombre] ([Organización])* + **Salir de soporte**.

---

## 6. Definition of Done

- Migración Prisma de las dos tablas.
- Tests de consentimiento, caducidad, revocación, jerarquía, bloqueo de contraseña y auditoría.
- i18n `es`/`en`.
