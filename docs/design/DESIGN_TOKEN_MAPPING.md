# Design Token Mapping (Figma → CSS Variables)

> **Source:** Directly retrieved from Figma Desktop MCP (`get_variable_defs`) on active document (`nodeId: 2:3595`).
> **Theme Policy:** Light theme only, flat design, subtle borders, no gradients, no glassmorphism, no neon, no dark mode.

## 1. Color Variables (Verified from Figma)

| Figma Variable    | Hex Value | Existing CSS Token (`packages/design-tokens/src/tokens.css`) | Status | Notes                                            |
| ----------------- | --------- | ------------------------------------------------------------ | ------ | ------------------------------------------------ |
| `color/canvas`    | `#f8fafc` | `--cs-color-bg` (`#f8fafc`)                                  | MATCH  | Main workspace canvas background                 |
| `color/surface`   | `#ffffff` | `--cs-color-surface` (`#ffffff`)                             | MATCH  | Cards, tables, sidebar, topbar                   |
| `color/subtle`    | `#f1f5f9` | `--cs-color-surface-secondary` (`#f1f5f9`)                   | MATCH  | Table header row, muted controls, hover bg       |
| `color/border`    | `#e2e8f0` | `--cs-color-border` (`#e2e8f0`)                              | MATCH  | 1px dividers, card/input/table borders           |
| `color/ink`       | `#0f172a` | `--cs-color-text-primary` (`#0f172a`)                        | MATCH  | Headings, primary body, table cell text          |
| `color/secondary` | `#475569` | `--cs-color-text-secondary` (`#475569`)                      | MATCH  | Descriptions, metadata, nav labels               |
| `color/muted`     | `#64748b` | `--cs-color-text-muted` (`#64748b`)                          | MATCH  | Section headers, pagination counts, placeholders |
| `color/blue`      | `#2563eb` | `--cs-color-primary` (`#2563eb`)                             | MATCH  | Primary button, active nav text/icon, links      |
| `color/hover`     | `#1d4ed8` | `--cs-color-primary-hover` (`#1d4ed8`)                       | MATCH  | Primary button hover                             |
| `color/blueTint`  | `#eff6ff` | `--cs-color-info-bg` (`#eff6ff`)                             | MATCH  | Active sidebar item bg, Investigating badge bg   |
| `color/success`   | `#16a34a` | `--cs-color-success` (`#16a34a`)                             | MATCH  | Live dot, environment footer icon                |
| `color/greenInk`  | `#166534` | **UPDATE** (currently `#15803d` in `badges.tsx`)             | ALIGN  | Resolved / Contained / Success badge text        |

## 2. Severity & Status Badge Tokens (Observed in Screenshot `2:3595`)

> **Audit note:** These severity/status tints appear visually in the `Incidents` screenshot (`2:3595`) but were NOT exposed as top-level variables in `get_variable_defs` yet. Align with Figma Foundations page when inspected.

| Semantic State       | Background                              | Text                                 | Usage          |
| -------------------- | --------------------------------------- | ------------------------------------ | -------------- |
| Critical             | `#fef2f2` (`--cs-severity-critical-bg`) | `#991b1b` (`--cs-severity-critical`) | Severity badge |
| High                 | `#fff7ed` (`--cs-severity-high-bg`)     | `#c2410c` (`--cs-severity-high`)     | Severity badge |
| Medium               | `#fefce8` (`--cs-severity-medium-bg`)   | `#a16207` (`--cs-severity-medium`)   | Severity badge |
| Low                  | `#eff6ff` (`--cs-severity-low-bg`)      | `#1d4ed8` (`--cs-severity-low`)      | Severity badge |
| Investigating / Open | `#eff6ff`                               | `#1d4ed8`                            | Status pill    |
| Contained / Resolved | `#f0fdf4`                               | `#166534` (`color/greenInk`)         | Status pill    |
| Triage               | `#fefce8`                               | `#a16207`                            | Status pill    |

## 3. Layout & Structural Metrics (Verified from Metadata `2:3595`, `2:3596`, `2:3902`)

| Property                     | Figma Value                                                      | Target Token / Tailwind Class         |
| ---------------------------- | ---------------------------------------------------------------- | ------------------------------------- |
| Reference Desktop Width      | `1440px` (also `1920`, `768`, `390` per `00 — Product Overview`) | Responsive breakpoints                |
| Sidebar Width                | `240px`                                                          | `--cs-sidebar-width: 240px`           |
| Top Navigation Height        | `64px`                                                           | `--cs-topbar-height: 64px`            |
| Environment Footer Height    | `42px`                                                           | `h-[42px]`                            |
| Workspace Padding            | `24px` (`x=24, y=24`)                                            | `p-6`                                 |
| Filter Bar Control Height    | `32px`                                                           | `h-8`                                 |
| Primary Action Button Height | `34px`                                                           | `h-[34px]` (`Button size="md"` tune)  |
| Data Table Header Height     | `36px`                                                           | `h-9` (`--cs-table-row-compact`)      |
| Data Table Row Height        | `42px`                                                           | `h-[42px]` (`--cs-table-row-default`) |
| Pagination Footer Height     | `48px`                                                           | `h-12`                                |
| Card / Table Radius          | `8px`                                                            | `rounded-[8px]`                       |
| Control / Badge Radius       | `6px` / `4px`                                                    | `rounded-[6px]` / `rounded-[4px]`     |
