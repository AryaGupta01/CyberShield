# Local Setup Guide

## Prerequisites

- Node.js `>= 22.0.0` (verified on `v24.12.0`)
- pnpm `>= 9.0.0` (verified on `11.20.0`)
- Docker & Docker Compose (verified on Docker `29.10.2` / Compose `v5.8.1`)

## Setup Steps

1. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
2. Install dependencies:
   ```bash
   pnpm install
   ```
3. Start core infrastructure (MongoDB replica set, Redis, Mailpit):
   ```bash
   pnpm infra:up
   ```
   _(Optional profiles: `pnpm infra:up:all` starts OpenSearch, Dashboards, MinIO, Prometheus, Grafana, and OTel Collector.)_
4. Run database index sync + default roles/permissions:
   ```bash
   pnpm db:migrate
   ```
5. Optionally seed fictional dev organizations & users (non-production only):
   ```bash
   pnpm db:seed
   ```
6. Start web, API, and workers:
   ```bash
   pnpm dev
   ```
