# CyberShield — Free Hosting & GitHub Deployment Guide

This guide deploys CyberShield using free-tier cloud services with zero hardcoded secrets and HTTPS enabled end-to-end.

## Free Stack Overview

| Layer | Service | Free Domain / Plan |
| --- | --- | --- |
| Source Code | **GitHub** | Free private/public repo |
| Frontend (`apps/web`) | **Vercel** | Free tier (`https://<project>.vercel.app`) |
| Backend API (`apps/api`) | **Render** | Free Docker Web Service (`https://<service>.onrender.com`) |
| Database | **MongoDB Atlas** | M0 Free Tier (512 MB replica set) |
| Redis / Queue Broker | **Upstash Redis** | Free Tier (`rediss://` TLS URL) |
| SMTP Email (optional) | **Resend** or **Brevo** | Free SMTP tier (replaces local Mailpit) |

> **Honest Free-Tier Limitations**
> - Render free Web Services sleep after ~15 minutes of inactivity (30–60s cold start on first request).
> - Render does not offer a free persistent background worker (`apps/workers`). Queue jobs stay safely in Upstash Redis until a worker is deployed.
> - Email verification/reset flows require real SMTP credentials (Resend/Brevo free tier).
> - `TOTP MFA`, `SAML/OIDC SSO`, payment billing, and external generative LLM calls remain intentionally disabled (honest UI notices are shown).

---

## Step 1: Verify Secrets Are Ignored & Push to GitHub

1. Confirm `.env` is **not** staged:
   ```powershell
   git status
   ```
   `.env` must never appear in `git status`.
2. Create an empty GitHub repository (do **not** initialize with README/LICENSE).
3. Review, commit, and push from `d:\CyberShield`:
   ```powershell
   git add .
   git status
   git commit -m "feat: prepare CyberShield for production deployment"
   git remote add origin https://github.com/<your-username>/<your-repo>.git
   git push -u origin main
   ```

---

## Step 2: Create MongoDB Atlas M0 (Free Database)

1. Sign up at [MongoDB Atlas](https://www.mongodb.com/cloud/atlas) and create an **M0 Free** cluster.
2. Under **Database Access**, create a database user with strong password (save it securely).
3. Under **Network Access**, allow access from Render (or `0.0.0.0/0` for dynamic free-tier IPs).
4. Click **Connect → Drivers** and copy the SRV connection string:
   ```text
   mongodb+srv://<user>:<password>@<cluster>.mongodb.net/cybershield_prod?retryWrites=true&w=majority
   ```
   *(URL-encode special characters in `<password>` if needed.)*

---

## Step 3: Create Upstash Redis (Free TLS Redis)

1. Sign up at [Upstash](https://upstash.com/) and create a free Redis database.
2. Copy the **`rediss://`** connection URL (TLS is natively supported by `@cybershield/queue`).

---

## Step 4: Deploy Backend API on Render (Free Docker Service)

1. Sign up at [Render](https://render.com/) and connect your GitHub repository.
2. Choose **New → Blueprint** and select `render.yaml` from the repo root (or create a Web Service manually pointing to `infrastructure/docker/Dockerfile.api`).
3. Fill the `sync: false` environment variables in Render Dashboard:
   - `MONGODB_URI` → your Atlas M0 SRV URL
   - `REDIS_URL` → your Upstash `rediss://` URL
   - `API_URL` → your Render service URL (e.g. `https://cybershield-api.onrender.com`)
   - `FRONTEND_URL` → your Vercel URL (fill right after Step 5)
   - `CORS_ALLOWED_ORIGINS` → your Vercel URL (comma-separated if adding a custom domain later)
   - `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `EMAIL_FROM` → from Resend/Brevo (or leave placeholder email values until configuring SMTP)
4. `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `CSRF_SECRET`, and `METRICS_TOKEN` are auto-generated securely by Render.
   - If generating manually locally, run:
     ```powershell
     node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
     ```
5. Verify API health:
   - `https://<your-api>.onrender.com/health/live` → `200 OK`
   - `https://<your-api>.onrender.com/health/ready` → `200 OK` (checks MongoDB + Redis)

> **Cross-Origin Cookie Requirement:**
> `render.yaml` sets `COOKIE_DOMAIN=""`, `COOKIE_SECURE=true`, and `COOKIE_SAME_SITE=none` so HttpOnly refresh cookies work between `*.vercel.app` and `*.onrender.com`.

---

## Step 5: Deploy Frontend on Vercel (Free)

1. Sign up at [Vercel](https://vercel.com/) and import your GitHub repository.
2. Set **Root Directory** to `apps/web`.
3. Add Environment Variables:
   - `NEXT_PUBLIC_API_URL` = `https://<your-api>.onrender.com/api/v1`
   - `NEXT_PUBLIC_WS_URL` = `https://<your-api>.onrender.com`
4. Deploy and copy your Vercel URL (e.g. `https://cybershield-web.vercel.app`).
5. Go back to **Render Dashboard** and update:
   - `FRONTEND_URL` = `https://cybershield-web.vercel.app`
   - `CORS_ALLOWED_ORIGINS` = `https://cybershield-web.vercel.app`
   Then trigger a redeploy of `cybershield-api`.

---

## Step 6: Run Database Migration on Atlas

From your local terminal (pointing **only** to migration, **never** run `db:seed` in production):

```powershell
$env:MONGODB_URI="mongodb+srv://<user>:<password>@<cluster>.mongodb.net/cybershield_prod?retryWrites=true&w=majority"
$env:MONGODB_DB_NAME="cybershield_prod"
pnpm --config.manage-package-manager-versions=false --config.verify-deps-before-run=false db:migrate
```

---

## Step 7: Free Custom Domain Options

- **Instant Free Subdomains:** `*.vercel.app` and `*.onrender.com` include free HTTPS automatically.
- **GitHub Student Developer Pack:** Students can claim a free `.me`, `.tech`, or `.dev` domain for 1 year (Namecheap / Name.com).
- After attaching a custom domain on Vercel (e.g. `https://app.yourdomain.me`), add it to `CORS_ALLOWED_ORIGINS` in Render.

---

## Step 8: Post-Deploy Smoke Test Checklist

1. Open `https://<your-web>.vercel.app/` → redirects to `/login`.
2. Open `https://<your-api>.onrender.com/health/ready` → MongoDB & Redis healthy.
3. Register a real account → verify organization creation & login.
4. Refresh the browser page → confirm HttpOnly refresh cookie silently restores session and redirects to `/overview`.
5. Confirm WebSocket live badge connects cleanly over WSS.
