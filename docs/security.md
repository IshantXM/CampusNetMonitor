# Authentication, authorization and auditing

## Trust boundaries

- Next.js serves the public landing and staff sign-in. Each protected Node route independently validates its access JWT, checks the active session and user in PostgreSQL, then evaluates the typed permission matrix. UI role checks are convenience only. No Server Actions, WebSockets or SSE streams are provided; do not add a new transport without equivalent checks.
- The FastAPI service is not the public application boundary. It requires a separate signing key, a 15-second, one-use assertion bound to user, session, HTTP method, path, query, and body digest. It verifies the assertion and independently rechecks the caller's active session and role in PostgreSQL. Do not expose its port publicly. Only the health/readiness endpoints intentionally return unauthenticated operational status.
- Mutations lock and recheck the current actor and session inside the database transaction. Role changes and suspensions revoke the subject's sessions transactionally. PostgreSQL serializes changes to the active-admin set; the database trigger protects the final active Super Admin even if the app check is bypassed.

## Credentials and data

- `AUTH_SIGNING_SECRET` and `GATEWAY_SECRET` are distinct random 32-byte keys, encoded as hex. The five-minute JWT stays in a Secure, HttpOnly, SameSite=Strict cookie. The separate refresh cookie is scoped to `/api/auth`; it holds an opaque 48-byte token. PostgreSQL stores only its SHA-256 digest. Refresh is transactional and reuse revokes the whole session family. Sessions are limited to eight hours; the refresh token is valid for at most two hours at a time. Concurrent refreshes from different tabs may revoke that session; sign in again.
- Passwords use Argon2id (64 MiB, 3 iterations, parallelism 1). Five failed attempts lock the account for 15 minutes. A PostgreSQL client bucket limits login attempts; unknown usernames use a dummy hash. With no explicitly trusted IP header, attempts share an unattributed bucket. Set the header only behind an edge that strips caller copies and writes the verified address; otherwise audit IP is null.
- Viewer device queries select only ID, name, status and building. IP, MAC and firmware are not selected from PostgreSQL for viewers. Audit actors include role snapshots and are not deleted when an account is suspended.
- Audit writes share the domain transaction. The runtime role has only `SELECT` and `INSERT` permissions on the audit table, and a PostgreSQL trigger rejects `UPDATE`, `DELETE` or `TRUNCATE`. Database owners or superusers still control the database; use externally retained audit exports if that threat matters. Store no student PII or raw telemetry in audit metadata.

## Staff routes

| Route | Permission |
|---|---|
| `POST /api/auth/login`, `POST /api/auth/refresh`, `POST /api/auth/logout` | Same-origin; credential or session-token checks as applicable |
| `GET /api/auth/session` | Active session |
| `GET /api/devices`, `GET /api/buildings` | Full or masked device read |
| `POST /api/devices`, `DELETE /api/devices/{id}` | Device write or delete |
| `POST /api/devices/{id}/reboot` | Device reboot; returns `202` for a queued simulation, no hardware command |
| `GET /api/alerts`, `POST /api/alerts/{id}/resolve` | Alert read or resolve |
| `GET/POST /api/admin/users`, `PATCH /api/admin/users/{id}/role`, `PATCH /api/admin/users/{id}/active` | Users manage; Super Admin only |
| `GET /api/admin/audit` | Audit read; Super Admin only |
| `GET /api/v1/models/*`, `GET /api/v1/dashboard/summary` | Analytics read |
| `GET /api/v1/incidents*`, `GET /api/v1/reports/{id}` | Alert read |
| Incident status, note, report and diagnosis writes under `/api/v1` | Alert resolve |

Mutation bodies are strict JSON and limited to 8 KiB. Send the configured origin on writes. Provide `{}` for refresh, logout, alert resolution and reboot. An absent, expired, suspended or revoked session returns `401`; insufficient permission returns `403`. Each rejection uses a request ID and does not reveal stack traces or credentials.
