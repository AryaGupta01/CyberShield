# CyberShield

**Collect. Detect. Investigate. Protect.**

CyberShield is a multi-tenant Enterprise Security Intelligence Platform architected as a modular monolith API (`apps/api`), independently deployable background workers (`apps/workers`), and a Next.js App Router frontend (`apps/web`) inside a Turborepo + pnpm monorepo.

## Phase 0 Status

This repository contains the **Phase 0 — Production-Oriented Software Foundation**. Full product modules (SIEM, SOAR, Detection Engine, Threat Intelligence, Forensics, Compliance, AI Copilot, Exposure) are intentionally scoped for subsequent phases.

## Quick Start

```bash
# 1. Install dependencies
pnpm install

# 2. Configure local environment
cp .env.example .env

# 3. Start core Docker services (MongoDB replica set, Redis, Mailpit)
pnpm infra:up

# 4. Sync database indexes, permissions, and roles
pnpm db:migrate

# 5. (Optional, dev-only) Seed fictional organizations & users
pnpm db:seed

# 6. Start all applications in dev mode
pnpm dev
```

## Service URLs (Local Development)

- **Web App:** `http://localhost:3000`
- **UI Primitives Preview (dev-only):** `http://localhost:3000/dev/components`
- **API Base:** `http://localhost:4000/api/v1`
- **Swagger / OpenAPI Docs:** `http://localhost:4000/api/docs`
- **Health (Live / Ready):** `http://localhost:4000/health/live` | `http://localhost:4000/health/ready`
- **Mailpit UI:** `http://localhost:8025`
- **Optional Profiles:** `pnpm infra:up:all` (OpenSearch `9200`, Dashboards `5601`, MinIO `9000/9001`, Prometheus `9090`, Grafana `3001`, OTel `4317/4318`)

## Common Scripts

- `pnpm build` — Build all packages and apps
- `pnpm typecheck` — TypeScript strict type checking
- `pnpm lint` — ESLint checks
- `pnpm format` / `pnpm format:check` — Prettier formatting
- `pnpm test` — Unit tests
- `pnpm test:integration` — API integration, tenant isolation, and RBAC tests
- `pnpm test:e2e` — Playwright end-to-end tests
- `pnpm infra:up` / `pnpm infra:down` — Manage local Docker Compose services
- `pnpm db:migrate` / `pnpm db:seed` — Database indexes, roles/permissions, and dev seed
