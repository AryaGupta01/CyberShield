# Security Policy

## Reporting a Vulnerability

Do **not** open public issues for suspected security vulnerabilities. Report vulnerabilities privately to the CyberShield security team with reproduction steps, affected component, and potential impact.

## Baseline Security Controls (Phase 0)

- Argon2id password hashing (OWASP parameters)
- Short-lived JWT access tokens kept in memory (never `localStorage`)
- HttpOnly, SameSite refresh cookies with SHA-256 hashing at rest, rotation, and reuse detection
- Server-side tenant isolation enforced on every tenant-scoped query and Socket.io room
- Fail-closed RBAC permission evaluation across 10 default roles
- Strict Pino log redaction for credentials, tokens, cookies, and API keys
- Helmet CSP headers, CORS allowlists, CSRF double-submit verification, NoSQL input sanitization, SSRF URL guard
- Append-oriented audit logging for authentication, membership, and organization actions

## High-Impact Automation Policy

All destructive or high-impact response actions (account suspension, endpoint isolation, firewall blocks) remain **disabled** until scoped authorization, human approval workflows, dry-run previews, expiry, and recovery plans are implemented.
