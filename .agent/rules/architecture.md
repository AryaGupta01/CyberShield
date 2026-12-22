# Architecture Rules
- Modular monolith API (`apps/api`) with independently deployable workers (`apps/workers`).
- Do NOT introduce microservices or Kubernetes without an approved ADR.
- Maintain strict package boundaries; prevent circular dependencies.
- Use transactional outbox (`OutboxEventModel`) when database state and queued events must stay consistent.

