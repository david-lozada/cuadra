# Feature: Support access (consent-gated impersonation)

> **status:** `current`  
> **owner:** plataforma  
> **last-verified:** 2026-12-22  
> **code:** `backend/src/modules/support-access/` · `frontend/src/features/support-access/`

Un `master`, `admin` o `support` puede entrar a la cuenta de un cliente para dar soporte **solo** si ese cliente autorizó el acceso. El cliente puede autorizar por su cuenta o aceptar una solicitud iniciada por un administrador. El cliente elige o confirma la duración, ve el historial y puede revocar en cualquier momento.

---

## 1. Purpose / Non-goals

### Purpose

Dar soporte real sobre la cuenta del cliente sin pedir su contraseña, con consentimiento explícito, caducidad y auditoría.

### Non-goals

- Impersonar sin consentimiento.
- Impersonar a `master`, a uno mismo, o (`admin`) a otro `admin`.
- Cambiar la contraseña o borrar al usuario impersonado.
- Acceso permanente.
- Que un administrador apruebe una solicitud mientras impersona al cliente.

---

## 2. Domain model

| Modelo | Campos |
|---|---|
| `SupportAccessGrant` | `userId`, `organizationId`, `grantedByUserId`, `expiresAt`, `revokedAt`, `createdAt` |
| `SupportImpersonationSession` | `grantId`, `adminUserId`, `targetUserId`, `organizationId`, `reason?`, `startedAt`, `endedAt`, `expiresAt` |
| `SupportAccessRequest` | `requestedById`, `targetUserId`, `organizationId?`, `reason`, `durationMinutes`, `status`, `expiresAt`, `respondedAt?`, `createdAt`, `updatedAt` |

Un grant activo es `revokedAt = null` y `expiresAt > now`. Duraciones de grant iniciado por el cliente: `1h`, `4h`, `24h` (máximo 24h). Las solicitudes usan `durationMinutes` entre 60 y 1440. Una solicitud `pending` vence a las 24h si nadie responde.

Estados de solicitud: `pending` | `approved` | `rejected` | `cancelled` | `expired`.

---

## 3. Business rules

1. El cliente autenticado con organización activa otorga o revoca **su** acceso.
2. Un `support`/`admin`/`master` puede crear una solicitud hacia un usuario `tenant` activo. No puede haber dos solicitudes `pending` vigentes para el mismo destinatario.
3. El destinatario acepta o rechaza **su** solicitud. Aceptar crea el grant estándar y deja el acceso visible en `/admin/support`.
4. Revocar cierra grants activos y termina sesiones de impersonación ligadas.
5. `POST /admin/impersonation/start` exige rol de sistema `master`, `admin` o `support` y un grant activo; si no, `403` `SUPPORT_ACCESS.CONSENT_REQUIRED`.
6. El JWT de impersonación dura `min(1h, grant.expiresAt)` y lleva `kind: 'tenant'`, `impersonatedBy` + `impersonationSessionId`.
7. Cada request con `impersonationSessionId` revalida sesión y grant; si caducó o se revocó → `401`.
8. Durante impersonación se bloquean cambio de contraseña, logout que invalidaría tokens del cliente, borrado del usuario, `select-org`, y cualquier mutación de grants o solicitudes (`SUPPORT_ACCESS.IMPERSONATION_MUTATION_BLOCKED`).

---

## 4. API

| Método | Ruta | Quién |
|---|---|---|
| `GET` | `/support-access` | Usuario autenticado con org |
| `POST` | `/support-access/grant` | Usuario autenticado con org |
| `POST` | `/support-access/revoke` | Usuario autenticado con org |
| `POST` | `/support-access/requests/:id/approve` | Destinatario autenticado |
| `POST` | `/support-access/requests/:id/reject` | Destinatario autenticado |
| `GET` | `/admin/impersonation/grants` | `support`/`admin`/`master` |
| `POST` | `/admin/impersonation/requests` | `support`/`admin`/`master` |
| `GET` | `/admin/impersonation/requests` | `support`/`admin`/`master` |
| `POST` | `/admin/impersonation/requests/:id/cancel` | `support`/`admin`/`master` |
| `POST` | `/admin/impersonation/start` | `support`/`admin`/`master` |
| `POST` | `/admin/impersonation/stop` | Sesión de impersonación activa |

---

## 5. UI

- `/settings`: tarjeta Soporte / Acceso de soporte, más solicitudes pendientes con **Aceptar** / **Rechazar**.
- Banner ligero en el shell tenant cuando hay una solicitud pendiente, con enlace a `/settings`.
- `/admin/users`: badge `Soporte autorizado` y botón **Entrar como soporte**.
- `/admin/support`: **Solicitar acceso**, grants activos y solicitudes pendientes/recientes. El diálogo busca clientes tenant activos por nombre o correo (filtro local si el catálogo cabe en una página; si no, `GET /admin/users?search=`).
- Banner persistente: *Modo soporte: viendo como [Nombre] ([Organización])* + **Salir de soporte**.

---

## 6. Definition of Done

- Migración Prisma aditiva de grants, sesiones y solicitudes.
- Tests de consentimiento, caducidad, revocación, jerarquía, bloqueo de contraseña, solicitudes y auditoría.
- i18n `es`/`en`.
