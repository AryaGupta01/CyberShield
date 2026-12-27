# API Registry (Phase 0)

Base URL: `/api/v1` (except `/health/*`, `/metrics`, `/api/docs`).

| Method | Path                                                | Auth                   | Permission            | Description                                        |
| ------ | --------------------------------------------------- | ---------------------- | --------------------- | -------------------------------------------------- |
| GET    | `/health/live`                                      | Public                 | —                     | Process liveness probe                             |
| GET    | `/health/ready`                                     | Public                 | —                     | DB + Redis readiness probe                         |
| GET    | `/metrics`                                          | Bearer `METRICS_TOKEN` | —                     | Prometheus metrics                                 |
| GET    | `/api/docs`                                         | Public (dev)           | —                     | Swagger UI (OpenAPI 3.1)                           |
| GET    | `/api/v1/system/version`                            | Public                 | —                     | API version info                                   |
| POST   | `/api/v1/system/queue-ping`                         | Bearer JWT             | Authenticated         | Enqueues `foundation-verification` job             |
| POST   | `/api/v1/auth/register`                             | Public                 | —                     | Register user (+ optional org)                     |
| POST   | `/api/v1/auth/verify-email`                         | Public                 | —                     | Verify email token                                 |
| POST   | `/api/v1/auth/login`                                | Public                 | —                     | Issue access token + HttpOnly refresh cookie       |
| POST   | `/api/v1/auth/refresh`                              | Refresh Cookie         | —                     | Rotate refresh token (reuse detection)             |
| POST   | `/api/v1/auth/logout`                               | Bearer JWT             | Authenticated         | Revoke session & clear cookies                     |
| POST   | `/api/v1/auth/forgot-password`                      | Public                 | —                     | Request reset token (enumeration-safe)             |
| POST   | `/api/v1/auth/reset-password`                       | Public                 | —                     | Reset password & revoke sessions                   |
| GET    | `/api/v1/auth/me`                                   | Bearer JWT             | Authenticated         | Current user + organizations                       |
| GET    | `/api/v1/auth/sessions`                             | Bearer JWT             | Authenticated         | Active sessions list                               |
| DELETE | `/api/v1/auth/sessions/:sessionId`                  | Bearer JWT             | Authenticated         | Revoke specific session                            |
| POST   | `/api/v1/auth/select-organization`                  | Bearer JWT             | Membership            | Set active org for session                         |
| GET    | `/api/v1/organizations`                             | Bearer JWT             | Authenticated         | List user organizations                            |
| POST   | `/api/v1/organizations`                             | Bearer JWT             | Authenticated         | Create organization                                |
| GET    | `/api/v1/organizations/:organizationId`             | Bearer JWT             | `organization:read`   | Get org details (tenant-isolated)                  |
| PATCH  | `/api/v1/organizations/:organizationId`             | Bearer JWT             | `organization:update` | Update org settings                                |
| GET    | `/api/v1/organizations/:organizationId/members`     | Bearer JWT             | `organization:read`   | List org members                                   |
| POST   | `/api/v1/organizations/:organizationId/invitations` | Bearer JWT             | `members:invite`      | Create member invitation                           |
| GET    | `/api/v1/audit`                                     | Bearer JWT             | `audit:read`          | List tenant audit events                           |
| GET    | `/api/v1/replay-lab/runs`                           | Bearer JWT             | `alerts:read`         | List sandbox replay runs                           |
| POST   | `/api/v1/replay-lab/runs`                           | Bearer JWT             | `rules:create`        | Run isolated A/B detection replay (no live alerts) |
| GET    | `/api/v1/replay-lab/debt-radar`                     | Bearer JWT             | `alerts:read`         | Transparent heuristic Detection Debt Radar         |
