# CyberShield — Environment Variables Reference

All environment variables are validated strictly by Zod in [packages/config/src/index.ts](file:///d:/CyberShield/packages/config/src/index.ts).

## Core Profiles

- `NODE_ENV`: `development` | `test` | `staging` | `production`
- `DEPLOYMENT_PROFILE`: `development` | `test` | `free-cloud` | `production`
- `APP_NAME`, `APP_VERSION`, `LOG_LEVEL`

## Server & Frontend Routing

- `API_HOST` (default `0.0.0.0`), `API_PORT` (default `4000`; Render `PORT` takes precedence)
- `FRONTEND_URL`, `API_URL`, `CORS_ALLOWED_ORIGINS`
- `NEXT_PUBLIC_APP_ENV`, `NEXT_PUBLIC_API_URL` (`/api/v1` for Vercel same-origin proxy), `NEXT_PUBLIC_WS_URL`
- `BACKEND_API_ORIGIN` (server-side Vercel rewrite target in `apps/web/next.config.ts`)

## Database & Redis

- `MONGODB_URI`, `MONGODB_DB_NAME`, `MONGODB_MAX_POOL_SIZE`, `MONGODB_MIN_POOL_SIZE`
- `REDIS_URL` (`rediss://` enables TLS & `enableReadyCheck: false`), `REDIS_KEY_PREFIX`, `WORKER_CONCURRENCY`

## Auth & Security

- `JWT_ACCESS_SECRET` (min 32 chars), `JWT_ACCESS_TTL`, `JWT_REFRESH_SECRET` (min 32 chars), `JWT_REFRESH_TTL_DAYS`
- `JWT_ISSUER`, `JWT_AUDIENCE`, `CSRF_SECRET` (min 32 chars)
- `COOKIE_DOMAIN` (blank for host-only), `COOKIE_SECURE` (`true` required in prod), `COOKIE_SAME_SITE` (`lax` with same-origin proxy, `none` for direct cross-origin)

## Feature Flags (Optional Infrastructure)

- `FEATURE_REGISTRATION_ENABLED` (keep `false` until SMTP verified)
- `FEATURE_REALTIME_EVENTS`
- `FEATURE_OPENSEARCH_ENABLED` (requires `OPENSEARCH_NODE`)
- `FEATURE_OBJECT_STORAGE_ENABLED` (requires `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY`, `S3_SECRET_KEY`)
- `FEATURE_EMAIL_ENABLED` (requires `SMTP_HOST`, valid `EMAIL_FROM`, and `SMTP_USER`/`SMTP_PASSWORD` in prod)
- `FEATURE_BACKGROUND_WORKERS_ENABLED` (`true` for combined free-cloud runtime; `false` when deploying standalone worker)
- `FEATURE_AI_ENABLED` (reserved for approved external LLM integration; currently read-only DB queries only)

## Observability

- `METRICS_ENABLED`, `METRICS_TOKEN` (min 16 chars), `OTEL_ENABLED`, `OTEL_SERVICE_NAME`, `OTEL_EXPORTER_OTLP_ENDPOINT`
