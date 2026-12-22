# System Architecture

CyberShield uses a **Modular Monolith API** (`apps/api`) with **independently deployable background workers** (`apps/workers`) and a **Next.js App Router frontend** (`apps/web`).

```
Browser (apps/web)
   │  REST (/api/v1) + Socket.io (authenticated org rooms)
   ▼
Express API (apps/api) ──► MongoDB (metadata, auth, audit, outbox, initial events)
   │                   ──► Redis (sessions/cache/rate-limit/BullMQ)
   │                   ──► Mailpit (local SMTP verification/reset)
   ▼
BullMQ Workers (apps/workers) ──► Idempotent consumers + Prometheus metrics
```

## Deferred Scale-Stage Services
- **OpenSearch** (optional Compose profile `opensearch`) for high-volume event search.
- **MinIO / S3** (optional Compose profile `storage`) for immutable evidence archives.
- **Prometheus / Grafana / OpenTelemetry Collector** (optional Compose profile `monitoring`).
- **Kafka** (documented future option only when throughput justifies replacing BullMQ event transport).

