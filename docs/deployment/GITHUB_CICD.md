# CyberShield — GitHub CI/CD & Pages Configuration

## Workflows

1. **CI Pipeline** — [.github/workflows/ci.yml](file:///d:/CyberShield/.github/workflows/ci.yml)
   - Runs on PRs and pushes to `main` / `develop`.
   - Jobs: `quality` (format check, typecheck, lint, unit tests, build), `integration` (MongoDB 8.0 + Redis 7.4 services), `security` (`pnpm audit`, Docker Compose validation).
2. **GitHub Pages Docs** — [.github/workflows/pages.yml](file:///d:/CyberShield/.github/workflows/pages.yml)
   - Publishes [docs-site/index.html](file:///d:/CyberShield/docs-site/index.html) to `https://aryagupta01.github.io/CyberShield/`.
   - Enable in GitHub: **Settings → Pages → Source: GitHub Actions**.

## Avoiding Duplicate Deployments

- Connect Vercel and Render directly to the `main` branch with GitHub branch protection requiring the `quality` CI check to pass before merging.
- Do **not** trigger manual Render/Vercel deploy hooks inside GitHub Actions while native provider auto-deploy is active.
