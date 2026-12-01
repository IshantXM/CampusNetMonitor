# Product Requirements Document

Status: draft | Owner: [name] | Last updated: [YYYY-MM-DD]

## 1. Project brief

- Name: [project name]
- One-sentence pitch: [user] can [outcome] through [approach].
- Problem: [specific pain supported by evidence]
- Current alternatives: [tools/workarounds and their limitations]
- Differentiator: [why this is meaningfully better]
- Deadline and judging criteria: [date/time/timezone; rubric]

## 2. Users and evidence

| Persona | Context and need | Current behavior | Evidence |
| --- | --- | --- | --- |
| [primary user] | [need] | [workaround] | [interview/research/source] |

List assumptions separately from validated findings. Do not invent interviews or metrics.

## 3. Outcomes

| Metric | Baseline | Target | Measurement method |
| --- | --- | --- | --- |
| [time to complete core task] | [unknown or observed] | [target] | [method] |
| [successful completion rate] | [baseline] | [target] | [method] |

## 4. Scope

### Must-have: one useful end-to-end journey

| ID | Requirement | Why it matters | Acceptance IDs |
| --- | --- | --- | --- |
| REQ-001 | [user can achieve core outcome] | [value] | AC-001, AC-002 |

### Should-have

- [enhancement, only after must-haves pass]

### Explicitly out of scope

- [feature not needed for this release]
- [production capability intentionally not implemented]

Do not add authentication, microservices, AI, or a database without a requirement that justifies them.

## 5. Constraints and quality requirements

| Area | Requirement | Verification |
| --- | --- | --- |
| Performance | [operation, p95 target, workload, environment] | [test/measurement] |
| Reliability | [failure and recovery expectations] | [test] |
| Accessibility | [applicable standard and key checks] | [automated + manual checks] |
| Security/privacy | [data classification and access expectations] | SECURITY.md |
| Cost | [budget, request/usage limits] | [measurement] |
| Compatibility | [browsers/devices] | [test matrix] |

## 6. AI requirements, if applicable

- AI's specific role and why a deterministic solution is insufficient: [reason].
- Model/provider and input/output contract: [reference TECH_STACK/API].
- Evaluation dataset, rubric, and release threshold: [reference TEST_STRATEGY].
- Uncertainty disclosure and human review requirements: [behavior].
- Timeout, provider failure, unsafe output, and budget exhaustion behavior: [fallback].
- Never present generated claims as verified facts without supporting verification.

## 7. Risks and open questions

| ID | Risk or question | Impact | Mitigation or decision | Owner |
| --- | --- | --- | --- | --- |
| RISK-001 | [external service unavailable during demo] | [impact] | [safe fallback] | [name] |

## 8. Change log

| Date | Change | Reason | Affected documents | Approved by |
| --- | --- | --- | --- | --- |
| [date] | [change] | [reason] | [files] | [name] |
