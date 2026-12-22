# Threat Model (Phase 0)

| Threat | Mitigation Implemented in Phase 0 | Residual / Future Hardening |
|---|---|---|
| **Authentication compromise** | Argon2id, short-lived JWT access tokens, HttpOnly refresh cookies, hashed tokens at rest, refresh rotation + family revocation on reuse, auth rate limiting, account enumeration protection | TOTP MFA, WebAuthn/passkeys, SAML/OIDC SSO |
| **Broken access control / IDOR** | Fail-closed RBAC middleware (`requirePermissions`), deny-by-default permission evaluator, platform admin denied private tenant data | Custom scoped RBAC UI + automated IDOR fuzzing |
| **Cross-tenant data leakage** | Server-side `requireTenantContext` membership verification, `requireTenantObjectId` DB helper, tenant-scoped Socket.io rooms, tenant-prefixed Redis cache keys | Dedicated tenant storage mode, OpenSearch tenant filters, S3 prefix IAM |
| **NoSQL / XSS / Injection** | Zod boundary validation, recursive `$`/`.` operator stripping (`sanitizeNoSqlInput`), Helmet CSP headers, no raw Mongoose docs returned | Output encoding review per Figma screen |
| **Queue poisoning / duplicates** | Typed BullMQ job contracts, correlation IDs, `idempotencyKey`, bounded retries + exponential backoff | Durable Redis/DB idempotency store, DLQ replay UI |
| **Unsafe outbound integrations (SSRF)** | `validateOutboundUrl` blocking loopback, RFC1918, metadata IPs, non-HTTP(S) schemes | Egress proxy + DNS pinning |
| **Evidence tampering** | Append-oriented `AuditLog` with redacted metadata | Cryptographic hash chaining + WORM/S3 Object Lock |
| **Prompt injection via logs** | Documented policy: AI Copilot (Phase 3) treats logs strictly as untrusted data, read-only approved tools only | Prompt sandbox evaluation |
| **Unauthorized automation** | High-impact response actions disabled in Phase 0 | Explicit approval workflow, dry-run preview, expiry, rollback |

