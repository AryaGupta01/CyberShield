# ADR 0001: Monorepo with Turborepo and pnpm

- **Status:** Accepted
- **Context:** CyberShield will grow past 100 screens with shared validation, permissions, types, design tokens, and UI components across `web`, `api`, and `workers`.
- **Decision:** Use Turborepo + pnpm workspaces with explicit internal package boundaries (`@cybershield/*`).
- **Consequences:** Single lockfile, deterministic builds, shared lint/TS strict configs, zero duplicated contracts.

