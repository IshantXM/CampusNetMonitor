# Acceptance Criteria and Release Gates

Status: draft | Owner: [name]

The original template is retained below. For the release-specific criteria and actual status, use `CAMPUSNETMIRROR_FINAL_PLAN.md` §18 and the release acceptance matrix in `BRAIN.md/TASKS.md`.

Criteria must be observable and unambiguous. Replace generic examples with actual product behavior before implementation. `not-run` is not `passed`.

## Product acceptance

### AC-001: Core outcome succeeds

- Requirement / flow: REQ-001 / FLOW-001.
- Given: [specific valid starting state and authorized actor].
- When: [specific user action and input].
- Then: [visible result, exact state change, and any persistence behavior].
- Verification: [TEST IDs and/or repeatable manual procedure].
- Status: not-run.
- Evidence: [run link, output, screenshot, commit, environment, date].

### AC-002: Invalid input is handled safely

- Requirement / flow: REQ-001 / FLOW-001.
- Given: [specific invalid/boundary input].
- When: [user submits it].
- Then: [specific actionable feedback; no unintended state change; recoverable input preserved].
- Verification: [TEST IDs].
- Status: not-run.
- Evidence: [details].

Add criteria for authorization, empty states, dependency failures, accessibility, performance, and other applicable requirements. Specify numeric thresholds and test conditions rather than saying “fast” or “secure.”

## Traceability matrix

| Requirement | Flow | Acceptance | Task | Test / procedure | Result / evidence |
| --- | --- | --- | --- | --- | --- |
| REQ-001 | FLOW-001 | AC-001 | TASK-003 | [TEST ID] | not-run |
| REQ-001 | FLOW-001 | AC-002 | TASK-004 | [TEST ID] | not-run |

## Release gates

Use `passed`, `failed`, `not-run`, or `not-applicable` with a justification. The checklist below starts unverified.

- [ ] Must-have product criteria pass, including applicable failure paths.
- [ ] Clean install from documented prerequisites and lockfile succeeds.
- [ ] Lint, typecheck where applicable, automated tests, and production build pass.
- [ ] Core journey works in the deployed environment, not only locally.
- [ ] Access controls and secret handling verified where applicable.
- [ ] Dependency/security findings triaged; no unresolved release-blocking findings.
- [ ] Keyboard and supported viewport/browser checks complete.
- [ ] Migration/setup and recovery steps tested where applicable.
- [ ] No unhandled errors or sensitive data leaks in the tested core journey.
- [ ] Environment example and project README are accurate.
- [ ] Demo and fallback rehearsed; prototype limitations disclosed.

## Release decision

- Candidate commit/artifact: [identifier].
- Environment and date: [details].
- Decision: [not ready / approved / approved with explicit exceptions].
- Blocking failures: [list].
- Exceptions: [risk, impact, owner, mitigation, expiry; do not quietly waive must-haves].
- Approver: [name].
