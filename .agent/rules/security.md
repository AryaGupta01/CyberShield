# Security Rules
- Always enforce server-side tenant context via `requireTenantContext` and `requireTenantObjectId`.
- Fail-closed authorization via `requirePermissions(...)`.
- Never log secrets, tokens, cookies, passwords, or private keys.
- Never store tokens in `localStorage`.
- Never execute arbitrary user code or allow unapproved high-impact automation.

