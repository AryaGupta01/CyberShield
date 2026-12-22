# Feature Registry

Status values: `NOT_STARTED` | `PLANNED` | `IN_PROGRESS` | `BLOCKED` | `IMPLEMENTED` | `TESTED` | `ACCEPTED`

| Feature ID | Description | PRD Ref | Priority | Figma Refs | Responsible Module | Status | Test Status |
|---|---|---|---|---|---|---|---|
| AUTH-001 | Registration, login, logout, email verify, password reset, rotating refresh + reuse detection, sessions | ADM-01 | P0 | AUTH-S01..S04 | `apps/api/src/modules/auth` | IMPLEMENTED | TESTED (API 5/5) |
| TENANT-001 | Multi-tenant organization CRUD, server-side membership resolution, tenant-scoped DB guards | ADM-01 | P0 | ONB-S01, ADM-01, ADM-06 | `apps/api/src/modules/organizations` | IMPLEMENTED | TESTED (API 5/5) |
| RBAC-001 | Permission registry, 10 default roles, fail-closed backend middleware | ADM-01 | P0 | ADM-02 | `packages/permissions` | IMPLEMENTED | TESTED (Unit+API) |
| AUDIT-001 | Append-oriented audit logging for auth, org, membership events | ADM-01 | P0 | GOV-04 | `apps/api/src/modules/audit` | IMPLEMENTED | TESTED (API 5/5) |
| QUEUE-001 | Redis + BullMQ foundation verification queue and idempotent worker | ING-02 | P0 | MON-07 | `packages/queue`, `apps/workers` | IMPLEMENTED | UNVERIFIED (Redis) |
| SHELL-001 | Global App Shell (`AppSidebar` 42 items, `AppTopbar`, `OrgSwitcher`, responsive drawer) | UX Sec 14 | P0 | `2:3596`, `2:3902` | `apps/web/src/components/layout` | PLANNED | NOT_STARTED |
| SIEM-001 | Source catalog, durable ingestion, normalization, log explorer | ING-01..03, HNT-01 | P0 | MON-01..03 | Phase 1 | PLANNED | NOT_STARTED |
| DETECT-001 | Detection engine, rule packs, replay lab, coverage, debt radar | DET-01..02 | P0/P1 | DET-02, DET-05..07 | Phase 1 | PLANNED | NOT_STARTED |
| ALERT-001 | Alert queue, triage, SLA, Explainable Alert Passport | ALT-01 | P0 | DET-01 | Phase 1 | PLANNED | NOT_STARTED |
| INCIDENT-001 | Incident case management, tasks, timeline, board view, closure checklist | INC-01 | P0 | `2:3595` (RSP-01), RSP-02 | Phase 1 | PLANNED | NOT_STARTED |
| SOAR-001 | Visual playbook studio, runs & guarded response approvals | SOAR-01..02 | P1 | RSP-04..06 | Phase 2 | NOT_STARTED | NOT_STARTED |
| INTEL-001 | Threat intelligence IOC registry, IP intel & entity graph | INT-01 | P1 | INT-01..03, INT-06 | Phase 2 | NOT_STARTED | NOT_STARTED |
| FORENSICS-001 | Evidence vault (SHA-256, chain of custody, legal hold) & Time Machine | FOR-01..02 | P1/P2 | RSP-03, RSP-07 | Phase 2 | NOT_STARTED | NOT_STARTED |
| EXPOSURE-001 | Asset inventory & vulnerability exposure management | AST-01, EXP-01 | P1 | MON-04, INT-04..05 | Phase 2 | NOT_STARTED | NOT_STARTED |
| COMPLIANCE-001 | ISO 27001 / SOC 2 / NIST CSF control workspace | GOV-01 | P2 | GOV-01..02 | Phase 3 | NOT_STARTED | NOT_STARTED |
| AI-001 | Evidence-grounded read-only AI Copilot | AI-01 | P2 | Topbar Copilot | Phase 3 | NOT_STARTED | NOT_STARTED |
