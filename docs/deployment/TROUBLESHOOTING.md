# CyberShield — Deployment Troubleshooting

1. **API stays in 503 on `/health/ready`**
   - Check `checks.database` and `checks.redis` in the JSON body.
   - Atlas M0: ensure Network Access allows `0.0.0.0/0` (Render uses dynamic IPs) and password special chars are URL-encoded (`@` → `%40`).
   - Upstash: ensure `REDIS_URL` uses `rediss://` (TLS), not `redis://`.
2. **Cookies not persisting after login on Vercel**
   - Confirm `NEXT_PUBLIC_API_URL=/api/v1` and `BACKEND_API_ORIGIN=https://<your-render-api>.onrender.com` are set on Vercel so requests go through the same-origin rewrite proxy.
   - On Render, keep `COOKIE_DOMAIN=""`, `COOKIE_SECURE=true`, `COOKIE_SAME_SITE=lax`.
3. **Socket.io fails to connect**
   - Confirm `NEXT_PUBLIC_WS_URL` points directly to Render (`https://<your-render-api>.onrender.com`) and `CORS_ALLOWED_ORIGINS` includes the exact Vercel origin (no trailing slash).
4. **Slow first request (30–60s)**
   - Expected on Render Free Web Service after ~15 min idle (cold start). Do not run fake keep-alive cron pings.
5. **Email verification not sending**
   - Resend requires a verified sender domain in `EMAIL_FROM`. Keep `FEATURE_EMAIL_ENABLED=false` and `FEATURE_REGISTRATION_ENABLED=false` until verified.
