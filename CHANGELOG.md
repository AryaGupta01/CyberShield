# Changelog

## [0.1.0] - 2026-12-21

### Added (Phase 0 — Production Software Foundation)

- Turborepo + pnpm monorepo with shared TypeScript and ESLint configs
- Core packages: `types`, `permissions`, `logger`, `config`, `security`, `validation`, `observability`, `queue`, `database`, `testing`, `design-tokens`, `ui`, `api-client`
- Express modular monolith API (`apps/api`) with `/api/v1`, OpenAPI/Swagger UI, Socket.io authenticated rooms, health/readiness probes, and restricted Prometheus `/metrics`
- Background worker (`apps/workers`) using BullMQ + Redis with idempotent job consumer and graceful shutdown
- Next.js App Router shell (`apps/web`) with provisional light flat design tokens, auth/org/permission state foundation, auth routes, error/unauthorized/not-found pages, and dev-only `/dev/components` preview
- Docker Compose environment (core MongoDB replica set, Redis, Mailpit + optional OpenSearch, MinIO, Prometheus, Grafana, OTel profiles) and multi-stage non-root Dockerfiles
- GitHub Actions CI pipeline and Dependabot config
- Unit, integration, tenant-isolation, RBAC, and Playwright E2E test suites
- Persistent `AGENTS.md`, `.agent/rules/`, `.agent/workflows/`, ADRs `0001`–`0004`, and PRD-aligned docs
