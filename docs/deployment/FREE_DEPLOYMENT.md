# CyberShield — Free-Tier Cloud Deployment Guide (₹0/month Target)

## Architecture

- **Source Control & CI/CD:** GitHub (`AryaGupta01/CyberShield`) + GitHub Actions
- **Frontend:** Vercel Hobby (`apps/web`, provisional `https://cybershield.vercel.app`)
- **Backend + Inline Worker:** Render Free Web Service (`apps/api`, provisional `https://cybershield-api.onrender.com`)
- **Database:** MongoDB Atlas M0 (512 MB shared replica set, TLS auto-enabled)
- **Queue Broker:** Upstash Free Redis (`rediss://` TLS, quota-safe `enableReadyCheck: false`)
- **Email (Optional):** Resend Free SMTP (enable only after verifying sender domain)
- **Object Storage (Optional):** Cloudflare R2 / Cloudinary free tier
- **Public Docs:** GitHub Pages (`https://aryagupta01.github.io/CyberShield/`)

## Estimated Monthly Cost

- **₹0 / month** within free-tier quotas (no paid workers, disks, or OpenSearch provisioned).

## Deployment Steps

1. Push verified code to `AryaGupta01/CyberShield` (never commit `.env`).
2. Provision **MongoDB Atlas M0** (`cybershield_prod`), allow Render egress (`0.0.0.0/0`), copy SRV URI.
3. Provision **Upstash Free Redis**, copy `rediss://` TLS URL.
4. Deploy **Render** using [render.yaml](file:///d:/CyberShield/render.yaml), populate `sync: false` vars (`MONGODB_URI`, `REDIS_URL`, `FRONTEND_URL`, `API_URL`, `CORS_ALLOWED_ORIGINS`).
5. Deploy **Vercel** with Root Directory `apps/web` ([apps/web/vercel.json](file:///d:/CyberShield/apps/web/vercel.json)) and set `NEXT_PUBLIC_APP_ENV`, `NEXT_PUBLIC_API_URL=/api/v1`, `NEXT_PUBLIC_WS_URL`, `BACKEND_API_ORIGIN`.
6. Run `pnpm db:migrate` against Atlas M0 (**never** run `db:seed` in production).
7. Smoke-test `/health/live`, `/health/ready`, `/` → `/login`, and `/dev/components` → `404`.

See [FREE_HOSTING_GUIDE.md](file:///d:/CyberShield/docs/deployment/FREE_HOSTING_GUIDE.md) for the exact Render & Vercel environment variable tables.
