# Component Registry & Dependency Graph

## 1. Shared Component Inventory

| Figma Component                    | Figma Node ID                                    | React Component                                        | Target File                                         | Priority   | Status                         |
| ---------------------------------- | ------------------------------------------------ | ------------------------------------------------------ | --------------------------------------------------- | ---------- | ------------------------------ |
| Sidebar                            | `2:3596`                                         | `AppSidebar`                                           | `apps/web/src/components/layout/app-sidebar.tsx`    | P0 (Shell) | PLANNED                        |
| Top navigation                     | `2:3902`                                         | `AppTopbar`                                            | `apps/web/src/components/layout/app-topbar.tsx`     | P0 (Shell) | PLANNED                        |
| Org Switcher                       | `I2:3902;2:289`                                  | `OrgSwitcher`                                          | `apps/web/src/components/layout/org-switcher.tsx`   | P0 (Shell) | PLANNED                        |
| Global Search Trigger (`⌘ K`)      | `I2:3902;2:295`                                  | `CommandSearch`                                        | `apps/web/src/components/layout/command-search.tsx` | P1         | PLANNED                        |
| Date Range Picker                  | `I2:3902;2:300`                                  | `DateRangePicker`                                      | `packages/ui/src/date-range-picker.tsx`             | P1         | PLANNED                        |
| Live Status Pill                   | `I2:3902;2:305`                                  | `LiveIndicator`                                        | `packages/ui/src/badges.tsx`                        | P1         | PLANNED                        |
| Primary Button                     | `2:5994`                                         | `Button`                                               | `packages/ui/src/primitives.tsx`                    | P0         | IMPLEMENTED (tune `34px`)      |
| Input / Search                     | `2:5997`                                         | `Input`                                                | `packages/ui/src/primitives.tsx`                    | P0         | IMPLEMENTED                    |
| Select / Filter Dropdown           | `2:5999`–`2:6005`                                | `Select`, `FilterDropdown`                             | `packages/ui/src/primitives.tsx`                    | P0         | PARTIAL                        |
| Form Field                         | —                                                | `FormField`                                            | `packages/ui/src/primitives.tsx`                    | P0         | IMPLEMENTED                    |
| Badge                              | —                                                | `Badge`                                                | `packages/ui/src/badges.tsx`                        | P0         | IMPLEMENTED                    |
| Severity Badge                     | `2:6032`, `2:6050`, `2:6068`, `2:6086`           | `SeverityBadge`                                        | `packages/ui/src/badges.tsx`                        | P0         | IMPLEMENTED                    |
| Status Badge                       | `2:6035`, `2:6053`, `2:6071`, `2:6089`, `2:6107` | `StatusBadge`                                          | `packages/ui/src/badges.tsx`                        | P0         | IMPLEMENTED (align `#166534`)  |
| Data Table                         | `2:6009`                                         | `DataTable` (`@tanstack/react-table`)                  | `packages/ui/src/data-table.tsx`                    | P0         | PLANNED                        |
| Pagination                         | `2:6116`                                         | `Pagination`                                           | `packages/ui/src/feedback.tsx`                      | P0         | IMPLEMENTED (add page numbers) |
| Page Header                        | `2:3939`                                         | `PageHeader`                                           | `packages/ui/src/feedback.tsx`                      | P0         | IMPLEMENTED (add eyebrow prop) |
| Empty / Error / Loading / Skeleton | —                                                | `EmptyState`, `ErrorState`, `LoadingState`, `Skeleton` | `packages/ui/src/feedback.tsx`                      | P0         | IMPLEMENTED                    |
| Dialog / Confirm Dialog / Drawer   | —                                                | `Dialog`, `ConfirmDialog`, `Drawer`                    | `packages/ui/src/overlay.tsx`                       | P0         | PLANNED                        |
| Tabs / Checkbox / Switch / Tooltip | —                                                | Radix-backed primitives                                | `packages/ui/src/controls.tsx`                      | P1         | PLANNED                        |

## 2. Component Dependency Graph

```mermaid
flowchart TD
  TOKENS["@cybershield/design-tokens (tokens.css)"]
  PRIMS["Primitives (Button, Input, Select, FormField, Badge, SeverityBadge, StatusBadge)"]
  FEEDBACK["Feedback (Skeleton, EmptyState, ErrorState, LoadingState, PageHeader, Pagination)"]
  OVERLAY["Overlays (Dialog, ConfirmDialog, Drawer, Dropdown, Tooltip)"]
  TABLE["DataTable (@tanstack/react-table + FilterBar + Pagination)"]
  SHELL["AppShell (AppSidebar + AppTopbar + OrgSwitcher + PermissionNav)"]
  SCREENS["Module Screens (Auth, Onboarding, Dashboard, Sources, Logs, Rules, Alerts, Incidents, ...)"]

  TOKENS --> PRIMS
  TOKENS --> FEEDBACK
  TOKENS --> OVERLAY
  PRIMS --> TABLE
  FEEDBACK --> TABLE
  PRIMS --> SHELL
  OVERLAY --> SHELL
  SHELL --> SCREENS
  TABLE --> SCREENS
  FEEDBACK --> SCREENS
```
