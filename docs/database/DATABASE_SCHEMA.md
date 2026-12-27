# Database Schema & Index Strategy

## Implemented Phase 0 Collections (`packages/database/src/models.ts`)

1. `users` — unique `email`, `passwordHash` (`select: false`), `status`, `isPlatformAdmin`, `mfaEnabled`
2. `organizations` — unique `slug`, `dataRegion`, `retentionDays`, `storageMode` (`SHARED` | `DEDICATED`)
3. `memberships` — unique `(organizationId, userId)`, `roleKeys`, `status`
4. `roles` — unique `(key, organizationId)`, system + future custom roles
5. `permissions` — unique `key`, `category`
6. `sessions` — `refreshTokenHash` (`select: false`), `previousTokenHashes` (`select: false`), `tokenFamily`, TTL on `expiresAt`
7. `invitations` — unique `tokenHash` (`select: false`), compound `(organizationId, email, status)`, TTL on `expiresAt`
8. `verificationtokens` — unique `tokenHash` (`select: false`), TTL on `expiresAt`
9. `passwordresettokens` — unique `tokenHash` (`select: false`), TTL on `expiresAt`
10. `auditlogs` — unique `eventId`, compound `(organizationId, occurredAt desc)`, `(organizationId, action, occurredAt desc)`
11. `apikeys` — unique `keyHash` (`select: false`), `prefix`, compound `(organizationId, revokedAt)`
12. `featureflags` — unique `key`, `enabled`, `organizationIds`
13. `outboxevents` — unique `eventId`, compound `(status, occurredAt)`

## Reserved Future Collections (Design Only)

`sources`, `assets`, `identities`, `events`, `parser_versions`, `rules`, `rule_versions`, `alerts`, `alert_evidence`, `incidents`, `case_events`, `tasks`, `comments`, `evidence`, `iocs`, `sightings`, `vulnerabilities`, `playbooks`, `playbook_versions`, `runs`, `approvals`, `notifications`, `integrations`, `controls`, `reports`, `usage_records`, `subscriptions`.
