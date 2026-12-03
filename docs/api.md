# API contract

The saved FastAPI schema is [openapi.json](openapi.json). Browser traffic uses the authenticated same-origin `/api/v1` gateway. Direct data calls to FastAPI require a per-request gateway assertion; use the browser API rather than making public calls to its loopback port. See [security.md](security.md) for staff auth, RBAC, inventory and audit routes. Error responses include `detail` and `request_id`.

| Method and path | Behavior |
|---|---|
| GET `/health`, `/ready` | Process liveness and model/database readiness, respectively. |
| GET `/api/v1/dashboard/summary` | Stored report and active-incident counts, synthetic location topology. |
| GET `/api/v1/incidents` | Filter by `status` and/or `category` before pagination; `sort=newest\|oldest`, `limit` 1–100 and `offset` ≥ 0. |
| GET `/api/v1/incidents/{id}` | Incident with up to 50 recent reports/events and 20 recent predictions. |
| POST `/api/v1/reports` | `{location_id, category, description}` → 201 with report and `incident_id`. Same location/category/UTC bucket shares an incident except for hostel maintenance. |
| GET `/api/v1/reports/{id}` | Single synthetic report. |
| POST `/api/v1/incidents/{id}/status` | `{status, note?}` → consecutive lifecycle step or `409`. |
| POST `/api/v1/incidents/{id}/notes` | `{note}` → 201 with saved timeline event. |
| GET `/api/v1/models/active` | Version, SHA-256, limitations, and approved sample/telemetry metadata. |
| GET `/api/v1/models/active/evaluation` | Saved, model-linked test counts and all seven missing-input comparisons. Runtime never recalculates or retrains the experiment. |
| POST `/api/v1/diagnoses` | Network-only archive feature. `{incident_id, sample_id, available_modalities}` → 201 with persisted, versioned advisory result; non-network tickets return `422`. |

Infrastructure categories are `network_outage`, `power_outage`, `water_supply_issue` and `hostel_maintenance`. The existing `slow_network`, `cannot_connect`, `weak_signal` and `disconnects` values remain supported. `hostel_maintenance` requires location `hostel-a` and creates a standalone ticket, even when several tickets are submitted at the same location in a single time bucket. These are staff-entered records, not instrument measurements.

Example: `{"incident_id":"INC-DEMO-1","sample_id":"mesh-event","available_modalities":["compute","memory"]}`. The complete response describes raw score, per-mask threshold, evidence by observed view, missing views, release/model provenance and caveats. It does not imply that the sample is telemetry about the selected incident. No input view means `422`; an unknown sample means `404`; inference failure means `503`. Inputs are limited to 8 KiB and mutations share a process-local 60/min default cap. Azure/AWS/other hosting is not assumed.
