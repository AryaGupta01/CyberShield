# Contributing to CyberShield

## Branching Strategy

- `main` — Production-ready code (protected; PR + CI required)
- `develop` — Integration branch (when active)
- `feat/<scope>-<short-name>` — Feature branches
- `fix/<scope>-<short-name>` — Bug fix branches
- `release/<version>` — Release preparation branches

## Commit Convention

Use [Conventional Commits](https://www.conventionalcommits.org/):

- `feat(auth): add refresh token reuse detection`
- `fix(api): handle malformed pagination cursor`
- `docs(adr): add tenant isolation decision record`
- `chore(ci): add docker compose validation step`

## Pull Request Checklist

- `pnpm format:check` passes
- `pnpm typecheck` passes
- `pnpm lint` passes
- `pnpm test` and `pnpm test:integration` pass for backend changes
- No secrets, tokens, or real tenant data included
- Documentation and `AI_HANDOFF.md` updated when architecture or contracts change
