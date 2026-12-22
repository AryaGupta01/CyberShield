# ADR 0002: Modular Monolith API + Dedicated Workers

- **Status:** Accepted
- **Context:** Early microservices add network, deployment, and consistency overhead without helping Phase 0 velocity.
- **Decision:** Build `apps/api` as a modular monolith organized by domain (`auth`, `organizations`, `audit`, `system`) alongside independently deployable `apps/workers` using BullMQ.
- **Consequences:** Clear module boundaries allow extracting high-throughput ingestion or detection services later when benchmarks warrant it.

