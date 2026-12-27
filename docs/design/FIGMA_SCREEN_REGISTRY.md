# Figma Screen Registry & Route Mapping

> **Audit Scope:** Extracted from live Figma Desktop MCP (`00 — Product Overview` `0:1`, selected frame `Incidents` `2:3595`, `Sidebar` `2:3596`, `Top navigation` `2:3902`). Reference sizes declared in Figma: `1920 · 1440 · 768 · 390`.
> **Legend:** `INSPECTED` = node ID & screenshot verified via MCP. `NAV_CONFIRMED` = confirmed in Figma Sidebar (`2:3596`), frame node ID pending selection/inspection. `PLANNED` = PRD/architecture screen pending Figma selection.

## Core & Auth Screens (Outside App Shell)

| Screen ID | Figma Node                  | Screen Name                       | Module        | Next.js Route                         | Feature        | Permissions   | APIs Required                                   | Status                       |
| --------- | --------------------------- | --------------------------------- | ------------- | ------------------------------------- | -------------- | ------------- | ----------------------------------------------- | ---------------------------- |
| OVR-DOC   | `2:69486`                   | Product Overview                  | Meta          | N/A                                   | —              | —             | —                                               | INSPECTED (reference)        |
| AUTH-S01  | **`2:7503`**                | Sign In (Account workspace)       | Auth          | `/login`                              | AUTH-001       | Public        | `POST /auth/login`                              | **INSPECTED & MATCHED**      |
| AUTH-S02  | **`2:7525`**                | Register (Registration)           | Auth          | `/register`                           | AUTH-001       | Public        | `POST /auth/register`                           | **INSPECTED & MATCHED**      |
| AUTH-S03  | **`2:7560`**                | Verify Email (Email verification) | Auth          | `/verify-email`                       | AUTH-001       | Public        | `POST /auth/verify-email`                       | **INSPECTED & MATCHED**      |
| AUTH-S04  | **`2:7576`** / **`2:7601`** | Forgot / Reset Password           | Auth          | `/forgot-password`, `/reset-password` | AUTH-001       | Public        | `POST /auth/forgot-password`, `/reset-password` | **INSPECTED & MATCHED**      |
| AUTH-S05  | **`2:7627`**                | Two-factor authentication         | Auth          | `/mfa`                                | AUTH-001 (ext) | Public        | Pending TOTP backend                            | **UI MATCHED (NO FAKE MFA)** |
| AUTH-S06  | **`2:7647`**                | SSO login                         | Auth          | `/sso`                                | AUTH-001 (ext) | Public        | Pending SAML/OIDC backend                       | **UI MATCHED (NO FAKE SSO)** |
| ONB-S01   | PENDING                     | Organization Onboarding           | Onboarding    | `/onboarding`                         | TENANT-001     | Authenticated | `POST /organizations`, `/sources`               | PLANNED                      |
| SYS-S01   | N/A                         | Unauthorized (403)                | System        | `/unauthorized`                       | RBAC-001       | Public        | —                                               | IMPLEMENTED                  |
| DEV-S01   | N/A                         | Component Preview                 | Design System | `/dev/components`                     | —              | Dev Only      | —                                               | IMPLEMENTED                  |

## Workspace Navigation Screens (All 42 Items from Figma Sidebar `2:3596`)

### WORKSPACE

| Screen ID | Figma Node  | Sidebar Item        | Route        | Feature      | Required Permission | Status        |
| --------- | ----------- | ------------------- | ------------ | ------------ | ------------------- | ------------- |
| WS-01     | PENDING     | Overview            | `/overview`  | RPT-01       | `alerts:read`       | NAV_CONFIRMED |
| WS-02     | PENDING     | Executive Dashboard | `/executive` | RPT-01       | `reports:generate`  | NAV_CONFIRMED |
| WS-03     | **`2:821`** | SOC Workspace       | WORKSPACE    | `/workspace` | COL-01              | `alerts:read` | **INSPECTED & MATCHED** |
| WS-04     | PENDING     | My Tasks            | `/tasks`     | INC-01       | `incidents:create`  | NAV_CONFIRMED |

### MONITOR

| Screen ID | Figma Node | Sidebar Item     | Route                 | Feature      | Required Permission | Status        |
| --------- | ---------- | ---------------- | --------------------- | ------------ | ------------------- | ------------- |
| MON-01    | PENDING    | Log Explorer     | `/monitor/events`     | SIEM-001     | `logs:read`         | NAV_CONFIRMED |
| MON-02    | PENDING    | Live Events      | `/monitor/live`       | SIEM-001     | `logs:read`         | NAV_CONFIRMED |
| MON-03    | PENDING    | Data Sources     | `/monitor/sources`    | SIEM-001     | `sources:create`    | NAV_CONFIRMED |
| MON-04    | PENDING    | Assets           | `/monitor/assets`     | EXPOSURE-001 | `organization:read` | NAV_CONFIRMED |
| MON-05    | PENDING    | Identities       | `/monitor/identities` | IDN-01       | `organization:read` | NAV_CONFIRMED |
| MON-06    | PENDING    | Network Activity | `/monitor/network`    | NET-01       | `logs:read`         | NAV_CONFIRMED |
| MON-07    | PENDING    | System Health    | `/monitor/health`     | ING-05       | `organization:read` | NAV_CONFIRMED |

### DETECT

| Screen ID | Figma Node | Sidebar Item         | Route                 | Feature    | Required Permission | Status        |
| --------- | ---------- | -------------------- | --------------------- | ---------- | ------------------- | ------------- |
| DET-01    | PENDING    | Security Alerts      | `/detect/alerts`      | ALERT-001  | `alerts:read`       | NAV_CONFIRMED |
| DET-02    | PENDING    | Detection Rules      | `/detect/rules`       | DETECT-001 | `rules:create`      | NAV_CONFIRMED |
| DET-03    | PENDING    | Correlation Engine   | `/detect/correlation` | DET-03     | `rules:create`      | NAV_CONFIRMED |
| DET-04    | PENDING    | Anomaly Detection    | `/detect/anomalies`   | AI-02      | `alerts:read`       | NAV_CONFIRMED |
| DET-05    | PENDING    | Detection Replay Lab | `/detect/replay-lab`  | DETECT-001 | `rules:create`      | NAV_CONFIRMED |
| DET-06    | PENDING    | Security Coverage    | `/detect/coverage`    | DETECT-001 | `organization:read` | NAV_CONFIRMED |
| DET-07    | PENDING    | Detection Debt Radar | `/detect/debt-radar`  | DETECT-001 | `rules:create`      | NAV_CONFIRMED |

### RESPOND

| Screen ID | Figma Node   | Sidebar Item            | Route                     | Feature          | Required Permission                    | Status                 |
| --------- | ------------ | ----------------------- | ------------------------- | ---------------- | -------------------------------------- | ---------------------- |
| RSP-01    | **`2:3595`** | **Incidents**           | **`/respond/incidents`**  | **INCIDENT-001** | **`incidents:manage` / `alerts:read`** | **INSPECTED (1440px)** |
| RSP-02    | PENDING      | Investigation Workspace | `/respond/investigations` | INCIDENT-001     | `incidents:manage`                     | NAV_CONFIRMED          |
| RSP-03    | PENDING      | Evidence Vault          | `/respond/evidence`       | FORENSICS-001    | `evidence:read`                        | NAV_CONFIRMED          |
| RSP-04    | PENDING      | Playbooks               | `/respond/playbooks`      | SOAR-001         | `automation:execute`                   | NAV_CONFIRMED          |
| RSP-05    | PENDING      | Automation Runs         | `/respond/runs`           | SOAR-001         | `automation:execute`                   | NAV_CONFIRMED          |
| RSP-06    | PENDING      | Approval Center         | `/respond/approvals`      | SOAR-001         | `automation:approve`                   | NAV_CONFIRMED          |
| RSP-07    | PENDING      | Incident Time Machine   | `/respond/time-machine`   | FORENSICS-001    | `evidence:read`                        | NAV_CONFIRMED          |

### INTELLIGENCE

| Screen ID | Figma Node | Sidebar Item              | Route                           | Feature      | Required Permission | Status        |
| --------- | ---------- | ------------------------- | ------------------------------- | ------------ | ------------------- | ------------- |
| INT-01    | PENDING    | Threat Intelligence       | `/intelligence`                 | INTEL-001    | `alerts:read`       | NAV_CONFIRMED |
| INT-02    | PENDING    | IOC Management            | `/intelligence/iocs`            | INTEL-001    | `alerts:read`       | NAV_CONFIRMED |
| INT-03    | PENDING    | IP Intelligence           | `/intelligence/ip`              | INTEL-001    | `alerts:read`       | NAV_CONFIRMED |
| INT-04    | PENDING    | Vulnerabilities           | `/intelligence/vulnerabilities` | EXPOSURE-001 | `organization:read` | NAV_CONFIRMED |
| INT-05    | PENDING    | Exposure Management       | `/intelligence/exposure`        | EXPOSURE-001 | `organization:read` | NAV_CONFIRMED |
| INT-06    | PENDING    | Entity Relationship Graph | `/intelligence/graph`           | INTEL-001    | `alerts:read`       | NAV_CONFIRMED |

### GOVERNANCE

| Screen ID | Figma Node | Sidebar Item      | Route                    | Feature        | Required Permission   | Status        |
| --------- | ---------- | ----------------- | ------------------------ | -------------- | --------------------- | ------------- |
| GOV-01    | PENDING    | Compliance        | `/governance/compliance` | COMPLIANCE-001 | `audit:read`          | NAV_CONFIRMED |
| GOV-02    | PENDING    | Security Controls | `/governance/controls`   | COMPLIANCE-001 | `audit:read`          | NAV_CONFIRMED |
| GOV-03    | PENDING    | Reports           | `/governance/reports`    | RPT-01         | `reports:generate`    | NAV_CONFIRMED |
| GOV-04    | PENDING    | Audit Logs        | `/governance/audit`      | AUDIT-001      | `audit:read`          | NAV_CONFIRMED |
| GOV-05    | PENDING    | Data Governance   | `/governance/data`       | ING-04         | `organization:update` | NAV_CONFIRMED |

### ADMINISTRATION

| Screen ID | Figma Node | Sidebar Item          | Route                 | Feature    | Required Permission   | Status        |
| --------- | ---------- | --------------------- | --------------------- | ---------- | --------------------- | ------------- |
| ADM-01    | PENDING    | Team Management       | `/admin/team`         | TENANT-001 | `members:manage`      | NAV_CONFIRMED |
| ADM-02    | PENDING    | Roles and Permissions | `/admin/roles`        | RBAC-001   | `members:manage`      | NAV_CONFIRMED |
| ADM-03    | PENDING    | Integrations          | `/admin/integrations` | ADM-03     | `organization:update` | NAV_CONFIRMED |
| ADM-04    | PENDING    | API Keys              | `/admin/api-keys`     | ADM-01     | `api_keys:manage`     | NAV_CONFIRMED |
| ADM-05    | PENDING    | Billing and Usage     | `/admin/billing`      | ADM-02     | `billing:manage`      | NAV_CONFIRMED |
| ADM-06    | PENDING    | Organization Settings | `/admin/settings`     | TENANT-001 | `organization:update` | NAV_CONFIRMED |

## Missing / Uninspected States to Request from Figma

- Tablet (`768px`) and Mobile (`390px`) responsive frames for App Shell & Data Table.
- Empty, Loading (skeleton), Error, Offline/Stale, and Unauthorized state frames.
- Board view variant for `Incidents` (`Board view` button visible on `2:3595`).
- `Create incident` modal / drawer frame.
- `AI Copilot` slide-over drawer frame.
