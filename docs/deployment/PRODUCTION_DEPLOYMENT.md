# CyberShield — Enterprise Production Deployment Guide

This guide outlines the upgrade path from the free public demonstration profile (`DEPLOYMENT_PROFILE=free-cloud`) to a reliable enterprise production deployment (`DEPLOYMENT_PROFILE=production`).

## Recommended Enterprise Upgrades

1. **Compute:** Upgrade Render Free Web Service to always-on instances (no cold starts) with autoscaling.
2. **Background Workers:** Set `FEATURE_BACKGROUND_WORKERS_ENABLED=false` on the API and deploy `@cybershield/workers` independently (`infrastructure/docker/Dockerfile.workers`).
3. **Database:** Upgrade MongoDB Atlas M0 → dedicated replica set (M10+) with automated backups, VPC peering, and IP allowlists.
4. **Search:** Provision OpenSearch and set `FEATURE_OPENSEARCH_ENABLED=true` with `OPENSEARCH_NODE`.
5. **Object Storage:** Enable S3 / Cloudflare R2 (`FEATURE_OBJECT_STORAGE_ENABLED=true`) with immutability/WORM for forensic evidence.
6. **Email & Auth:** Verify sending domain in Resend (`FEATURE_EMAIL_ENABLED=true`), then enable `FEATURE_REGISTRATION_ENABLED=true`.
7. **Observability:** Enable OpenTelemetry (`OTEL_ENABLED=true`) and scrape bearer-protected `/metrics` from Prometheus/Grafana.
8. **Secrets Management:** Rotate all secrets regularly via managed secret store; never reuse demo credentials.
