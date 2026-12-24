# Cuadra

Control total. Cero estrés. Todo Cuadra.
Sistema de Gestión Administrativa — Administrative Management System.

## Architecture

Monorepo with pnpm workspaces:

```
Cuadra/
  backend/       # NestJS + Prisma + PostgreSQL
  frontend/      # Next.js App Router (static export) + shadcn/ui + Tailwind v4
  .spec/         # Source of truth (specs)
```

## Prerequisites

- Node.js >= 20
- pnpm >= 9
- PostgreSQL 16 (local or Docker)
- Redis 7 (optional in dev)

## Quick Start

```bash
pnpm install
# Start Postgres (see .spec/DevOps/deployment.md)
pnpm --filter backend exec prisma migrate deploy
pnpm --filter backend exec tsx prisma/seed.ts
pnpm dev
```

- Backend: http://localhost:4000/api
- Frontend: http://localhost:3000

## Staging deploy (VPS)

Automated on push to `dev` after CI. Docs: [`.spec/DevOps/deployment.md`](.spec/DevOps/deployment.md).

```bash
# On the VPS (one-time)
cp .env.production.example .env.production   # edit secrets + FRONTEND_URL
bash scripts/deploy.sh
# App: https://YOUR_IP:8443
```

## Default Credentials (seed)

| User | Password | Role |
|------|----------|------|
| admin@cuadra.app / glozada | 000000 | Platform master (no org) |
| demo@cuadra.app / demo | 000000 | Demo tenant executive |

**Change after first login on any shared environment.**

## End-to-end tests

Playwright lives in `e2e/`. Local and CI runs expect Postgres, the API, and the frontend:

```bash
pnpm --filter backend exec prisma migrate deploy
pnpm --filter backend exec tsx prisma/seed.ts
# start backend + frontend, then:
pnpm --filter e2e test
```

`E2E_BASE_URL` defaults to `http://localhost:3000` and `E2E_API_URL` defaults to `http://localhost:4000/api`. Auth setup logs in once per role and reuses `e2e/.auth/<role>.json` so login stays under the 5/min rate limit.

### Staging GitHub Secrets

The nightly workflow `.github/workflows/e2e-staging.yml` runs read-only smoke + the route crawler against Render staging. Add these repository secrets:

| Secret | Required | Purpose |
|---|---|---|
| `E2E_STAGING_EMAIL` | yes | Staging tenant executive email |
| `E2E_STAGING_PASSWORD` | yes | Staging tenant executive password |
| `E2E_STAGING_ADMIN_EMAIL` | no | Platform admin email for admin-route crawl |
| `E2E_STAGING_ADMIN_PASSWORD` | no | Platform admin password |
| `E2E_MANAGER_EMAIL` | no | Existing staging manager; skipped if unset |
| `E2E_MANAGER_PASSWORD` | no | Staging manager password |
| `E2E_EMPLOYEE_EMAIL` | no | Existing staging employee; skipped if unset |
| `E2E_EMPLOYEE_PASSWORD` | no | Staging employee password |

Staging never creates users, never runs the write-endpoint permission matrix, and never executes destructive POS/product flows (`E2E_READ_ONLY=true`).

## Scripts

| Command | Description |
|---------|-------------|
| `pnpm dev` | Start both backend and frontend in dev mode |
| `pnpm build` | Build both packages for production |
| `pnpm lint` | Lint all packages |
| `pnpm typecheck` | TypeScript check all packages |
| `pnpm test` | Run all tests |

## Stack

### Backend
- **Framework**: NestJS
- **ORM**: Prisma (PostgreSQL)
- **Auth**: JWT access (15m) + refresh tokens
- **Cache**: Redis (optional; in-memory fallback)

### Frontend
- **Framework**: Next.js App Router (`output: 'export'`)
- **UI**: shadcn/ui + Tailwind v4
- **State**: TanStack Query / Table, offline Dexie for POS
- **i18n**: Client-side es/en
