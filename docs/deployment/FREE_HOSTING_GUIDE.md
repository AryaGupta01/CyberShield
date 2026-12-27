# CyberShield — Free-Cloud Production Environment & Deployment Guide

Target zero-cost demonstration stack: **Vercel** (`apps/web`) + **Render** (`apps/api` with optional inline worker) + **MongoDB Atlas M0** + **Upstash Redis** + **Resend SMTP** (optional) + **Cloudflare R2** (optional). **OpenSearch is disabled** in free deployment and falls back to MongoDB tenant-scoped indexed search.

## Configuration Profiles

| Profile         | `NODE_ENV`    | `DEPLOYMENT_PROFILE` | Notes                                                                                                                                                 |
| --------------- | ------------- | -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Local Dev       | `development` | `development`        | Local MongoDB + Redis, `FEATURE_REGISTRATION_ENABLED=true`, optional services off by default                                                          |
| Testing         | `test`        | `test`               | Automated unit/integration tests, SMTP skipped                                                                                                        |
| Free Cloud Demo | `production`  | `free-cloud`         | Combined API + inline worker, Atlas M0 tuned pool (`10/1`), Upstash TLS Redis, MongoDB log search fallback, registration disabled until SMTP verified |
| Full Production | `production`  | `production`         | Separate `@cybershield/workers`, OpenSearch, S3/R2, Resend SMTP enabled                                                                               |

## Safe Environment Templates

- [.env.example](file:///d:/CyberShield/.env.example) — local development
- [.env.production.example](file:///d:/CyberShield/.env.production.example) — cloud/production reference
- [apps/web/.env.example](file:///d:/CyberShield/apps/web/.env.example) — Vercel frontend
- [apps/api/.env.example](file:///d:/CyberShield/apps/api/.env.example) — Render API
- [apps/workers/.env.example](file:///d:/CyberShield/apps/workers/.env.example) — standalone worker

---

## Feature Flags (Optional Infrastructure)

All optional services fail safely without requiring credentials when disabled:

| Flag                                 | Free-Cloud Default | Effect When `false`                                                                       |
| ------------------------------------ | ------------------ | ----------------------------------------------------------------------------------------- |
| `FEATURE_OPENSEARCH_ENABLED`         | `false`            | Uses MongoDB tenant-scoped text/regex indexed search (`searchBackend: "mongodb-indexed"`) |
| `FEATURE_OBJECT_STORAGE_ENABLED`     | `false`            | No S3/R2 credentials required; no storage connection attempted                            |
| `FEATURE_EMAIL_ENABLED`              | `false`            | No SMTP credentials required; no SMTP connection attempted                                |
| `FEATURE_BACKGROUND_WORKERS_ENABLED` | `true` (on Render) | Set `false` when running standalone `@cybershield/workers`                                |
| `FEATURE_AI_ENABLED`                 | `false`            | Read-only grounded Copilot only; no external LLM calls                                    |
| `FEATURE_REGISTRATION_ENABLED`       | `false`            | Public registration blocked until production SMTP is verified                             |
| `FEATURE_REALTIME_EVENTS`            | `true`             | Authenticated Socket.io gateway enabled                                                   |

---

## Render Configuration (Backend API + Combined Worker)

- Blueprint: [render.yaml](file:///d:/CyberShield/render.yaml)
- Runtime: Docker (`./infrastructure/docker/Dockerfile.api`, context `.`)
- Equivalent non-Docker Build Command: `pnpm install --no-frozen-lockfile && pnpm --filter @cybershield/api... build`
- Equivalent Start Command: `node apps/api/dist/server.js` (binds to `process.env.PORT` with fallback to `API_PORT`)
- Health Check Path: `/health/live` (Readiness: `/health/ready` checks MongoDB + Redis only)

### Exact Render Environment Variables

**Required (Set manually in Render Dashboard — `sync: false`):**

- `MONGODB_URI` — MongoDB Atlas M0 SRV URL (`mongodb+srv://...`)
- `REDIS_URL` — Upstash Redis TLS URL (`rediss://...`)
- `FRONTEND_URL` — Your Vercel URL (`https://<app>.vercel.app`)
- `API_URL` — Your Render URL (`https://<api>.onrender.com`)
- `CORS_ALLOWED_ORIGINS` — Your Vercel URL (comma-separated if adding custom domain)

**Auto-generated securely by Render (`generateValue: true`):**

- `JWT_ACCESS_SECRET` (min 32 chars)
- `JWT_REFRESH_SECRET` (min 32 chars)
- `CSRF_SECRET` (min 32 chars)
- `METRICS_TOKEN` (min 16 chars)

**Pre-configured in `render.yaml`:**

- `NODE_ENV=production`
- `DEPLOYMENT_PROFILE=free-cloud`
- `API_HOST=0.0.0.0`
- `API_PORT=4000`
- `LOG_LEVEL=info`
- `MONGODB_DB_NAME=cybershield_prod`
- `MONGODB_MAX_POOL_SIZE=10`
- `MONGODB_MIN_POOL_SIZE=1`
- `WORKER_CONCURRENCY=2`
- `COOKIE_DOMAIN=""`
- `COOKIE_SECURE=true`
- `COOKIE_SAME_SITE=lax` (same-origin via Vercel proxy; set `none` only if bypassing the proxy)
- `METRICS_ENABLED=true`
- `FEATURE_REGISTRATION_ENABLED=false`
- `FEATURE_REALTIME_EVENTS=true`
- `FEATURE_OPENSEARCH_ENABLED=false`
- `FEATURE_OBJECT_STORAGE_ENABLED=false`
- `FEATURE_EMAIL_ENABLED=false`
- `FEATURE_BACKGROUND_WORKERS_ENABLED=true`
- `FEATURE_AI_ENABLED=false`

**Optional (Only needed when enabling `FEATURE_EMAIL_ENABLED=true` with Resend SMTP):**

- `SMTP_HOST=smtp.resend.com`
- `SMTP_PORT=465`
- `SMTP_SECURE=true`
- `SMTP_USER=resend`
- `SMTP_PASSWORD` (Resend API key)
- `EMAIL_FROM` (verified sender address)

---

## Vercel Configuration (Frontend + Same-Origin API Proxy)

- Config file: [apps/web/vercel.json](file:///d:/CyberShield/apps/web/vercel.json)
- Root Directory: `apps/web`
- Framework Preset: `Next.js`
- Install Command: `pnpm install --no-frozen-lockfile`
- Build Command: `pnpm --filter @cybershield/web... build`

### Exact Vercel Environment Variables

| Variable              | Value                                    | Classification                                            |
| --------------------- | ---------------------------------------- | --------------------------------------------------------- |
| `NEXT_PUBLIC_APP_ENV` | `production`                             | Required                                                  |
| `NEXT_PUBLIC_API_URL` | `/api/v1`                                | Required (uses same-origin proxy)                         |
| `NEXT_PUBLIC_WS_URL`  | `https://<your-render-api>.onrender.com` | Required (direct WSS for Socket.io)                       |
| `BACKEND_API_ORIGIN`  | `https://<your-render-api>.onrender.com` | Required (server-side rewrite target in `next.config.ts`) |

> **Why Same-Origin Proxy?** `next.config.ts` rewrites `/api/v1/*` and `/health/*` to `BACKEND_API_ORIGIN`, making HttpOnly refresh cookies **first-party same-origin** (`SameSite=Lax` works reliably across Safari/Brave/Incognito). Access tokens stay strictly in memory (`useAuthStore`), never in `localStorage`.

---

## Step-by-Step Deployment Checklist

1. **GitHub:** Push updated branch after reviewing `git status` (never commit `.env`).
2. **MongoDB Atlas M0:** Create free 512MB cluster, add DB user, allow network access (`0.0.0.0/0` for dynamic Render IPs), copy SRV URI.
3. **Upstash Redis:** Create free Redis DB, copy `rediss://` TLS URL (`enableReadyCheck: false` is auto-applied for TLS to save command quota).
4. **Render:** Deploy via Blueprint ([render.yaml](file:///d:/CyberShield/render.yaml)), enter required `sync: false` variables, verify `/health/live` (`200`) and `/health/ready` (`200`).
5. **Vercel:** Import repo with Root Directory `apps/web`, set all 4 Vercel env vars, deploy.
6. **Wire CORS:** Set Render `FRONTEND_URL` and `CORS_ALLOWED_ORIGINS` to the deployed Vercel URL and redeploy API.
7. **Database Migrate (Atlas only — NEVER `db:seed`):**
   ```powershell
   $env:MONGODB_URI="<atlas-srv-uri>"
   $env:MONGODB_DB_NAME="cybershield_prod"
   pnpm --config.manage-package-manager-versions=false --config.verify-deps-before-run=false db:migrate
   ```
8. **Optional Email:** Configure Resend SMTP → set `FEATURE_EMAIL_ENABLED=true` → verify delivery → set `FEATURE_REGISTRATION_ENABLED=true`.
9. **Smoke Test:** Verify `/` redirects to `/login`, `/health/ready` returns `200`, `/dev/components` returns `404`, and Socket.io connects over WSS.
