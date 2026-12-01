# Database Schema

Status: draft | Owner: [name]

If the project does not persist data, mark this document `not applicable` and explain why. Do not add a database merely to fill this template. Adapt tables to collections or other storage models as needed.

## Storage overview

- Engine/version: [reference TECH_STACK].
- Data classification: [public/internal/personal/sensitive].
- Tenancy and ownership model: [single user/multi-user/multi-tenant].
- Identifier, timestamp, and timezone conventions: [details].

## Entity catalog

| Entity | Purpose | Owner/access scope | Related requirements |
| --- | --- | --- | --- |
| [entity] | [purpose] | [scope] | [REQ IDs] |

## Entity definition template

### [table / collection name]

| Field | Type | Required? | Default | Constraints | Sensitivity |
| --- | --- | --- | --- | --- | --- |
| [field] | [type] | [yes/no] | [value/none] | [PK/FK/unique/check] | [classification] |

- Relationships and cardinality: [details].
- Deletion behavior: [restrict/cascade/set null/retention; justify].
- Indexes and motivating queries: [fields, uniqueness, query patterns].
- Access rules: [who can read/create/update/delete; enforce server-side].
- Invariants and transaction boundaries: [rules].
- Concurrency/conflict behavior: [strategy].

## Migration plan

- Migration tool and command: [reference TECH_STACK].
- Versioned migrations committed in: [path].
- Fresh database setup and upgrade-from-previous-version tests: [procedures].
- Production rollout order: [backward-compatible changes where needed].
- Rollback/forward-fix plan and destructive change safeguards: [details].
- Never run production migrations or destructive data operations without explicit authorization.

## Test data and lifecycle

- Deterministic seeds: [command/path]; use fictional data only.
- Isolation and cleanup: [dedicated test database/schema; never production].
- Retention, deletion, and export rules: [details].
- Backup schedule, protection, and restore verification: [details or N/A].

## Verification checklist

- [ ] Required fields, uniqueness, and relationships enforced at the storage layer where supported.
- [ ] Ownership/tenant isolation tested where applicable.
- [ ] Transaction rollback and concurrent writes tested where relevant.
- [ ] Migration works on a fresh database and the supported prior schema.
- [ ] Indexes reviewed against real query patterns.
- [ ] Sensitive fields excluded from unintended API responses and logs.
