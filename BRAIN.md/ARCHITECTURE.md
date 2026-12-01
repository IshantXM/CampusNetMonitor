# System Architecture

Status: draft | Owner: [name]

## Context and boundaries

- Users and actors: [roles].
- System responsibilities: [what this project does].
- External systems: [providers/services].
- Trust boundaries: [browser/server/database/provider].
- Constraints and non-goals: [reference PRD].

## Candidate diagram

Adapt this example; remove components the project does not need.

```mermaid
flowchart LR
    User[User] --> UI[Client UI]
    UI --> API[Application API]
    API --> DB[(Database if required)]
    API --> Provider[External service if required]
```

## Component responsibilities

| Component | Responsibility | Inputs/outputs | Failure behavior | Owner |
| --- | --- | --- | --- | --- |
| [component] | [purpose] | [contract] | [recovery] | [name] |

Keep validation and business rules in clear, testable boundaries. Never put privileged credentials in a browser bundle.

## Core request lifecycle

1. [User action and client-side feedback].
2. [Server validates request, identity, and authorization where applicable].
3. [Business rules execute; database changes use appropriate transactions].
4. [External calls use bounded timeouts and explicit failure handling].
5. [Response follows API contract; UI updates accessibly].
6. [Structured logs record a request ID without sensitive payloads].

## Reliability decisions

- Timeout budgets: [per dependency and total request budget].
- Retry policy: [bounded retries for safe operations; backoff; no unsafe duplicate writes].
- Idempotency and concurrent updates: [approach or N/A with reason].
- Partial failure and compensation: [behavior].
- Cache freshness/invalidation: [approach or N/A].
- Background work and queue behavior: [only if needed].
- Availability and recovery targets: [measurable targets].

## Deployment and operations

- Environment topology and network access: [details].
- Build artifact and release process: [details].
- Migration and rollback strategy: [details; reference DATABASE_SCHEMA].
- Health/readiness checks: [contracts; avoid leaking internals].
- Logs, metrics, tracing, and actionable alerts: [details].
- Backup/restore responsibility: [details or N/A].
- Expected load and cost estimate: [assumptions and calculations].

## Architecture decision records

### ADR-001: [decision title]

- Status/date: [proposed/accepted/superseded; date].
- Context: [problem and constraints].
- Options: [alternatives].
- Decision and rationale: [choice].
- Consequences: [benefits, costs, risks].
- Revisit trigger: [condition].
