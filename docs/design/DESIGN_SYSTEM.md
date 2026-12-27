# CyberShield Design System

- **Visual Source of Truth:** Approved CyberShield Figma File (`00 — Product Overview`, `25` product module pages, `7` prototype flows)
- **Functional Source of Truth:** [PRD.md](../product/PRD.md) / [CyberShield_PRD.docx](../../CyberShield_PRD.docx)
- **Core Brand Identity:** `CyberShield` · `SECURITY INTELLIGENCE` · _Collect. Detect. Investigate. Protect._
- **Fictional Reference Tenant in Figma:** `Northstar Financial` (never hardcode in production — always load active org from API)

## Visual Direction

- **Light theme only** — white surfaces (`#FFFFFF`), slate canvas (`#F8FAFC`), crisp 1px borders (`#E2E8F0`), primary blue (`#2563EB`).
- **Flat enterprise UI** — no glossy effects, no gradients, no glassmorphism, no neon accents, no decorative 3D.
- **Typography:** `Inter` for UI & tables; `JetBrains Mono` for IDs (`INC-1042`), timestamps (`14:38 UTC`), SLA countdowns, logs, and technical payloads.
- **Accessibility:** WCAG 2.2 AA target — keyboard navigation, visible focus rings, color-independent severity/status labels, semantic `<table>` structure.

## Global Application Shell (Inspected from `2:3596` & `2:3902`)

1. **Left Sidebar (`240px`, collapsible):**
   - Header (`64px`): Blue rounded shield mark + `CyberShield` / `SECURITY INTELLIGENCE` + collapse icon.
   - Scrollable navigation with 7 grouped sections (42 items total): `WORKSPACE`, `MONITOR`, `DETECT`, `RESPOND`, `INTELLIGENCE`, `GOVERNANCE`, `ADMINISTRATION`.
   - Active item: `#EFF6FF` background, `#2563EB` text & icon.
   - Footer (`42px`): Green shield icon + environment label (`Production workspace` / dev badge).
2. **Top Navigation Bar (`64px`):**
   - Left: Organization switcher dropdown + `/` + current module breadcrumb.
   - Right: Global search trigger (`⌘ K`), Global time range picker (`Last 24 hours`), Live status indicator (`● Live`), Notifications bell, AI Copilot trigger (`Copilot`), Help button (`?`), User profile menu (`MR`).
3. **Main Content Area (`bg-[#F8FAFC]`, `p-6`):**
   - Uppercase module breadcrumb eyebrow (e.g., `RESPOND / CASE MANAGEMENT`) in `#2563EB`.
   - Page heading (`Incidents`) + subtitle metadata + right-aligned action buttons (`Board view`, `Create incident`).
   - Filter toolbar (`32px` compact controls: Search, Status, Severity, Owner, SLA, Saved views).
   - Bordered flat card/table container with sticky header, `1px` row dividers, semantic pills, and pagination footer.

## Audit Findings & Gaps to Fix During Implementation

1. **Table Column Gap Bug (Confirmed in `2:3595`):** In Figma `Incidents`, `Incident ID` (`58px`) directly touches `Title` (`"INC-1042Privileged account credential replay"`). Our React `DataTable` MUST apply proper horizontal cell padding (`px-3`) and `min-w-[96px]` on monospace ID columns.
2. **Sidebar Item Density (`42` links):** In `1024px` height, `GOVERNANCE` and `ADMINISTRATION` scroll off-screen. Make groups collapsible (accordion or section toggle) while preserving active route expansion and keyboard navigation.
3. **Uninspected Figma Pages:** Only `00 — Product Overview` (`0:1`) and `Incidents` (`2:3595`) are directly inspected via Desktop MCP so far. Auth, Onboarding, Dashboards, Responsive (`768px` / `390px`), Empty/Loading/Error/Unauthorized variants must be inspected per module before building final screens.
4. **Hardcoded Variables Gap:** Severity/status pill colors are not yet published as Figma variables — standardize them into `packages/design-tokens/src/tokens.css` first.
