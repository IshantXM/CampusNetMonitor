# Delivery Tasks

Status: in-progress | Owner: Project owner | Deadline: TBD

## Release acceptance — 2026-12-01

This section uses the final plan's TASK and AC IDs. The original scaffold history is retained below.

| Plan work | Acceptance ID | Release evidence |
|---|---|---|
| TASK-001/002: Decision, protocol and audit | AC-DATA-01, AC-DATA-02 | WITNESS author link 404; licensed GuifiSants v1.2 fallback. Pinned snapshot, audit, 37 embargoed captures, no exact aggregate duplicates, no timestamp overlap. |
| TASK-003/004/005: Baselines, matched dropout and error analysis | AC-ML-01, AC-ML-02 | `artifacts/mesh-study/` contains seeds/config, manifest, predictions, baselines, seven paired masks and error examples. Locked rerun matched AP, AUROC, threshold, recall, outside-window rate and alert counts exactly on the host. |
| TASK-006: API, model and persistence | AC-API-01, AC-API-02, AC-INC-01 | 10 Python tests passed, including PostgreSQL 18.7 grouping/persistence, all 14 sample-and-mask export comparisons, rejection without saving and lifecycle conflict checks. Migration applied; PostgreSQL backup restored to a separate DB and predictions were readable. |
| TASK-007: Incident review and provenance | AC-UI-01, AC-001, AC-002 | Chromium smoke covers the reference-inspired landing, dashboard navigation, report, status, note, inference, visible provenance and mobile keyboard behavior. See the recorded workflow. |
| TASK-008: Quality gates | AC-REPRO-01 | Locked Python sync, Ruff, Node lint/typecheck/unit tests and production build passed. Production lock audits reported no known vulnerabilities. Full Compose release reached healthy API, web and PostgreSQL services with alternate loopback ports; CI configuration is included. |
| TASK-009/010: Evidence and handoff | AC-REPORT-01 | 25 report pages and 11 slide pages verified; generated tables use saved results; MP4 captured from passing Playwright workflow. See `docs/deliverables`. |

The supported target is a private synthetic demo, not a live or public campus rollout. Public deployment, live transfer validation and a formal cross-browser accessibility audit are not verified.

## Staff security release (latest)

| Area | Verification |
|---|---|
| AC-SEC-01: Database connection and security schema | Prisma deployed `202612010001_security` to the existing `CampusNetMonitor` database. Alembic applied the API schema, and the bootstrap admin and four sample access points were provisioned. A separate PostgreSQL test database rejected editing the audit table and demoting its last active Super Admin. |
| AC-SEC-02: Zero-trust access, revocation and masking | Both the direct Python data endpoint and unauthenticated Next inventory returned `401`. Chromium verified Secure/HttpOnly/SameSite cookies, origin enforcement, viewer masking, role enforcement, replay detection, logout, lockout, and transactional audit creation. |
| AC-SEC-03: Full-stack handoff | Native production build and both health endpoints passed on Windows using loopback ports 13008 and 18008. Ruff and ESLint passed; 14 Python tests (with PostgreSQL), 3 Node unit tests and 5 Playwright Chromium tests passed. The latest landing screenshot and workflow recording are in `docs/deliverables`. |

The runtime privilege role is separate from migration ownership. Real equipment actions, public production hosting and remote CI for this release were not verified.

## Rules

- Each task should have one clear outcome small enough to implement and verify.
- Include requirement IDs, acceptance IDs, dependencies, and verification commands or procedures.
- Build a vertical slice before adding more screens or features.
- Status: `todo`, `in-progress`, `blocked`, `verified`, `deferred`.
- Do not mark work verified if checks failed, were skipped, or were not run.

## Milestones

| Milestone | Exit condition | Time budget |
| --- | --- | --- |
| M0: Scope | Approved core flow, acceptance criteria, stack | [budget] |
| M1: Skeleton | Clean setup, CI, deployed shell, configuration validation | [budget] |
| M2: Vertical slice | Core flow works end-to-end with tests | [budget] |
| M3: Hardening | Failure paths, access rules, accessibility, release gates | [budget] |
| M4: Submission | Rehearsed demo, evidence, README, required artifacts | [budget] |

## Current implementation record (2026-12-01)

| Task | Outcome | Requirement / acceptance | Status | Verification / evidence |
|---|---|---|---|---|
| TASK-001 | Scope and stack documented in `CAMPUSNETMIRROR_FINAL_PLAN.md` | Research demo scope | verified | Plan document reviewed |
| TASK-002 | Next.js + shadcn/ui frontend scaffold, FastAPI API, SQLAlchemy persistence, Compose config | AC-001 | in-progress | Host frontend/API verified; PostgreSQL container healthy; full combined image build not completed |
| TASK-003 | Dashboard, incident list, demo report submission, lifecycle update, demo heuristic endpoint | REQ-001 / AC-001 | verified | HTTP 200 dashboard, report create, detail timeline, and status transition smoke checked locally |
| TASK-004 | API input validation and failure responses | AC-002 | verified | `python -m pytest`: 4 passed |
| TASK-005 | Research dataset/model integration | Research plan | todo | Dataset access/audit gate remains |
| TASK-006 | Report and presentation | Deliverables | todo | Draft only |

Reserve explicit time for testing, deployment, and rehearsal: [budget]. Cut should-haves before cutting core verification.

## Backlog

The entries below are planning seeds, not approved application requirements.

| Task | Outcome | Requirement / acceptance | Depends on | Owner | Status | Verification / evidence |
| --- | --- | --- | --- | --- | --- | --- |
| TASK-001 | Resolve discovery and approve scope | [IDs] | None | [name] | todo | [review record] |
| TASK-002 | Initialize project, lockfile, env validation, CI | [IDs] | TASK-001 | [name] | todo | [clean setup + checks] |
| TASK-003 | Implement minimal deployed vertical slice | REQ-001 / AC-001 | TASK-002 | [name] | todo | [TEST IDs + run evidence] |
| TASK-004 | Verify validation and failure/recovery paths | REQ-001 / AC-002 | TASK-003 | [name] | todo | [TEST IDs] |
| TASK-005 | Complete applicable security and accessibility checks | [IDs] | TASK-003 | [name] | todo | [evidence] |
| TASK-006 | Run release gates and rehearse submission | [IDs] | TASK-004, TASK-005 | [name] | todo | [release + demo evidence] |

## Task detail template

### TASK-[number]: [title]

- Goal and scope: [specific behavior; exclusions].
- Requirements / acceptance: [IDs].
- Dependencies: [tasks/services/decisions].
- Files or components likely affected: [paths].
- Test plan: [success, edge, failure, security paths].
- Definition of done: [observable conditions].
- Actual validation: [command, environment, result, evidence link].
- Remaining risks: [details].

## Blockers and scope changes

| Date | Blocker/change | Impact | Decision / next action | Owner |
| --- | --- | --- | --- | --- |
| [date] | [item] | [impact] | [action] | [name] |
