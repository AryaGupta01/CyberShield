# ADR 0004: Authentication & Session Management

- **Status:** Accepted
- **Context:** Security SaaS requires strong credential storage, safe session renewal, and zero `localStorage` token exposure.
- **Decision:** Argon2id password hashing, short-lived JWT access tokens kept in memory, HttpOnly SameSite refresh cookies with SHA-256 hashed storage, rotation on every refresh, and full token-family revocation on reuse detection.
- **Consequences:** Prepared extension points for TOTP MFA, WebAuthn/passkeys, and SAML/OIDC SSO without faking them in Phase 0.

