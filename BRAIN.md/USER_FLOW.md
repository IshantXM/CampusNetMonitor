# User Flows

Status: draft | Owner: [name]

## Journey map

| Flow | Actor | Goal | Entry point | Success outcome | Requirements |
| --- | --- | --- | --- | --- | --- |
| FLOW-001 | [primary user] | [goal] | [screen/link] | [observable outcome] | REQ-001 |

## FLOW-001: [core journey]

- Preconditions: [identity, data, permissions, connectivity].
- Trigger: [user action].
- Success postcondition: [observable state and persisted effect if applicable].

| Step | User action | System behavior | UI state | Acceptance |
| --- | --- | --- | --- | --- |
| 1 | [arrive] | [load permitted content] | [default/empty/loading] | [AC ID] |
| 2 | [provide input] | [validate input] | [feedback] | AC-002 |
| 3 | [submit] | [process once safely] | [pending] | [AC ID] |
| 4 | [view outcome] | [show confirmed result] | [success] | AC-001 |

## Alternate and failure paths

Document applicable cases; mark inapplicable cases with a reason.

| Condition | Expected behavior | Recovery | Acceptance |
| --- | --- | --- | --- |
| First use / no data | [helpful empty state] | [next action] | [ID] |
| Invalid or boundary input | [specific validation] | [preserve/correct input] | AC-002 |
| Duplicate submission | [no unintended duplicate effect] | [return result/status] | [ID] |
| Slow/offline network | [honest status] | [safe retry] | [ID] |
| Session expiry / access denial | [safe response] | [sign-in/navigation] | [ID] |
| Missing/deleted resource | [not-found state] | [return to valid view] | [ID] |
| External service failure | [no fake success] | [fallback or retry] | [ID] |
| Refresh/back navigation | [defined state behavior] | [resume/restart] | [ID] |

## Other flows to evaluate

- Onboarding/authentication only if required.
- Edit/delete and confirmation/undo if data can be modified.
- Sharing/permissions if multiple users collaborate.
- User export/deletion if personal data is stored.

## Flow verification

- [ ] Each must-have has a complete success path and applicable failure paths.
- [ ] Each step maps to a real screen/API behavior and an acceptance criterion.
- [ ] Keyboard-only and mobile journeys considered.
- [ ] Demo follows the same user journey as the real application.
