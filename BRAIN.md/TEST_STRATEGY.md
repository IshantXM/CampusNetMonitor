# Test Strategy

Status: draft | Owner: [name]

Aim for risk-based coverage of required behavior, not a promise to test every possible state. This template provides a plan; executable tests must be created for the chosen application.

## Test layers

| Layer | What to verify | Isolation | Planned tool |
| --- | --- | --- | --- |
| Static checks | Formatting/lint, types where applicable, build | No services | [tool] |
| Unit | Business rules, validation, transformations, boundary cases | Mock external boundaries | [tool] |
| Component | Interaction, loading/empty/error states, accessible semantics | Controlled services | [tool or N/A] |
| Integration / contract | API schemas, persistence, permissions, migrations | Dedicated test services/database | [tool] |
| End-to-end | Core user journey and high-risk recovery paths | Test deployment and fictional users | [tool] |
| Security | Ownership isolation, injection handling, secrets, abuse limits | Authorized test environment | [tool/procedure] |
| Accessibility | Automated checks plus keyboard/screen-reader review | Supported browsers | [tool/procedure] |
| Performance | Agreed latency/load budgets | Controlled workload, authorized environment | [tool/procedure] |
| Deployment smoke | Startup, health, assets, core flow | Actual release deployment | [tool/procedure] |

Do not perform invasive security or load tests against third-party or production systems without permission.

## Test case catalog

| Test ID | Requirement / acceptance | Layer | Scenario | Expected result | Path / procedure |
| --- | --- | --- | --- | --- | --- |
| TEST-001 | REQ-001 / AC-001 | E2E | [valid core journey] | [exact result] | [path] |
| TEST-002 | REQ-001 / AC-002 | Unit/integration | [invalid input] | [rejection without mutation] | [path] |

Expand with applicable scenarios:

- Empty/null/malformed data, minimum/maximum boundaries, Unicode, and timezone cases.
- Unauthenticated access, cross-user/tenant access, expired sessions, and insufficient roles.
- Duplicate requests, concurrent updates, transaction rollback, and retry safety.
- External timeouts, provider errors, rate limits, and partial failures.
- Refresh/navigation, mobile layouts, keyboard operation, and lost connectivity.

## Fixtures and determinism

- Use fictional data, controlled clocks, repeatable seeds, and isolated test accounts.
- Mock external APIs for regular CI; keep authorized sandbox checks separate.
- No test should depend on execution order or another test's leftover state.
- Define cleanup and timeouts; investigate flaky tests rather than hiding them with endless retries.
- Regression tests should reproduce bugs before the fix when practical.

## AI evaluation, if applicable

- Fixed versioned evaluation set: [path, provenance, consent, representative cases].
- Rubric: [correctness, groundedness, safety, structured output, latency, cost].
- Thresholds: [measurable per-category targets and release blockers].
- Test prompt injection, unsafe output, malformed responses, and provider failure.
- Evaluate repeated runs when outputs vary; record model/version/settings.
- Separate deterministic adapter tests from live model evaluations.
- Human review: [owner/procedure]; disclose dataset limits and uncertainty.

## CI and release validation

1. Install from lockfile in a clean environment.
2. Validate configuration with test-only secrets and services.
3. Run applicable static checks, unit, integration, and contract tests.
4. Build the production artifact.
5. Run core E2E tests against an appropriate test deployment.
6. Run secret/dependency scans and retain sanitized reports.
7. Require agreed checks before merge/release; run deployed smoke tests after release.

Exact commands belong in `TECH_STACK.md`. Restrict untrusted pull requests from accessing secrets. Set a meaningful coverage policy for critical modules, but do not treat a coverage percentage as proof of correctness.

## Validation record

| Date | Commit | Environment | Command / procedure | Result | Evidence / follow-up |
| --- | --- | --- | --- | --- | --- |
| [date] | [commit] | [environment] | [actual check] | [passed/failed/not-run] | [output/link] |

No application checks have been run as part of generating this template.
