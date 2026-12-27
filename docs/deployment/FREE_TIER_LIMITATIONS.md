# CyberShield — Free-Tier Limitations & Resource Guardrails

> A free public demonstration deployment is **NOT** equivalent to a production SLA environment.

| Service                     | Free-Tier Constraint                                                                      | CyberShield Mitigation                                                                               |
| --------------------------- | ----------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| **Render Free Web Service** | Sleeps after ~15 min inactivity (30–60s cold start); no free persistent background worker | Combined inline worker (`WORKER_CONCURRENCY=2`); no artificial keep-alive pings                      |
| **MongoDB Atlas M0**        | 512 MB storage, shared CPU/RAM, connection limits                                         | Pool capped (`MONGODB_MAX_POOL_SIZE=10`, `min=1`), indexed log search fallback instead of OpenSearch |
| **Upstash Free Redis**      | Daily/monthly command quota; TLS recommended                                              | `rediss://` TLS with `enableReadyCheck: false` to cut redundant `INFO` commands                      |
| **Resend Free Tier**        | Sender domain verification required for arbitrary recipients                              | `FEATURE_EMAIL_ENABLED=false` and `FEATURE_REGISTRATION_ENABLED=false` until verified                |
| **OpenSearch**              | No free managed cluster                                                                   | Disabled (`FEATURE_OPENSEARCH_ENABLED=false`); MongoDB text/regex fallback                           |
| **AI / LLM**                | External free quotas vary and logs must not leak                                          | `FEATURE_AI_ENABLED=false`; Copilot uses strictly read-only tenant DB queries                        |
| **Auth Extras**             | Real MFA/SSO providers require setup                                                      | `/mfa` and `/sso` intentionally block submission with honest notices                                 |
