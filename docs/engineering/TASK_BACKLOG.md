# Implementation Task Backlog (Design-to-Code Rollout Plan)

> **Execution rule:** Implement module-by-module in dependency order. Do NOT implement all 42 screens simultaneously. Every module ships with real API integration (or explicitly labeled dev fixtures only during visual review), loading/empty/error/unauthorized states, typecheck, lint, and tests.

## Priority Order

1. **Design Tokens (`packages/design-tokens`)**
   - Add `--cs-color-green-ink: #166534`, `--cs-sidebar-width: 240px`, `--cs-topbar-height: 64px`.
   - Align `StatusBadge` success/resolved text to `#166534`.
   - Update `Button` `md` height option to match `34px` primary CTA in Figma (`2:5994`).
2. **Shared UI Components (`packages/ui`)**
   - Implement `DataTable` (`@tanstack/react-table`) with proper `px-3` cell padding (fixes Figma `Incident ID`/`Title` overlap bug), sticky header, sorting, compact/default density.
   - Enhance `PageHeader` with optional uppercase eyebrow breadcrumb (`RESPOND / CASE MANAGEMENT`).
   - Enhance `Pagination` with numbered page buttons (`‹ 1 2 ›`) and range label (`1–5 of 12`).
   - Add `Dialog`, `ConfirmDialog`, `Drawer`, `FilterDropdown`, `DateRangePicker`.
3. **Global Application Shell (`apps/web/src/components/layout`)**
   - Build `AppSidebar` (collapsible `240px` rail, 7 grouped sections, 42 permission-aware links, active `#EFF6FF`/`#2563EB` state, environment footer).
   - Build `AppTopbar` (`64px`, `OrgSwitcher`, breadcrumb, `⌘ K` search trigger, date range, Live badge, notifications, Copilot trigger, help, profile menu).
   - Responsive mobile drawer (`768px` / `390px`).
4. **Authentication Screens** (`/login`, `/register`, `/verify-email`, `/forgot-password`, `/reset-password`) — wire to existing Phase 0 `/api/v1/auth/*` endpoints.
5. **Organization Onboarding** (`/onboarding`) — wire to `POST /api/v1/organizations` + future source wizard.
6. **Dashboard** (`/overview`, `/executive`, `/workspace`, `/tasks`) — after inspecting Figma frames.
7. **Log Sources** (`/monitor/sources`, `/monitor/health`) — backend `ING-01` & `ING-05`.
8. **Log Explorer** (`/monitor/events`, `/monitor/live`) — backend `ING-02/03` & `HNT-01`.
9. **Detection Rules** (`/detect/rules`, `/detect/replay-lab`, `/detect/coverage`, `/detect/debt-radar`) — backend `DET-01..02`.
10. **Alerts** (`/detect/alerts`) — backend `ALT-01` + Explainable Alert Passport.
11. **Incidents** (`/respond/incidents` — **Figma `2:3595` already inspected!**) — backend `INC-01` + Board view & Create modal.
12. **Remaining Enterprise Modules** (Evidence, Playbooks/SOAR, Approvals, Time Machine, Threat Intel, Assets/Exposure, Compliance, Reports, Audit Logs, Admin).
