# ADR 0003: Shared-Database Tenant Isolation (Extensible to Dedicated)

- **Status:** Accepted
- **Context:** Users may belong to multiple organizations; zero cross-tenant leakage is mandatory.
- **Decision:** Phase 0 uses shared-database isolation keyed by `organizationId`, enforced server-side via `requireTenantContext` and `requireTenantObjectId`. `Organization.storageMode` (`SHARED` | `DEDICATED`) reserves future per-tenant storage isolation.
- **Consequences:** Every tenant-scoped repository, cache key, queue payload, and Socket.io room MUST carry verified `organizationId`.

