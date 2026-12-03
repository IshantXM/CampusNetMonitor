# Campus Net Monitor

Campus Net Monitor is a staff-only prototype for recording **network outages, power and water incidents, and hostel maintenance tickets**. It replaces scattered reports with one queue: staff can see where an issue was reported, review its history, and record what happened next. Records are entered manually against synthetic campus locations. The application does not detect outages, measure availability, or connect to campus equipment.

## What the application does

| Capability | Implemented behaviour |
| --- | --- |
| Infrastructure reports | Staff select a location, issue category, and fictional description. The application creates or links an incident and records a receipt event. |
| Hostel maintenance | Each report for **Hostel A · Common Area** creates a separate ticket, even when several repairs are reported in the same time bucket. |
| Incident queue | Filter by category and status, sort by time, and page through results. The dashboard's text search searches the current page only. |
| Triage and history | Open a ticket, review the submitted reports, add notes, and advance its status one step at a time. |
| Staff access | Viewers read records; Network Engineers and Super Admins can perform operational writes. Account provisioning is administrator-only. |
| Synthetic inventory and alerts | Review example access points and alerts. Where permitted, resolve an alert or record a simulated reboot. No hardware command is issued. |
| Archived research | A separate analytics page displays saved evaluation results. Scoring an approved archived sample is optional, network-only, and not evidence about the reported incident. |

## Architecture

```mermaid
flowchart LR
    Browser[Staff browser] -->|Same-origin HTTP| Web[Next.js UI and route handlers]
    Web -->|Prisma: sessions, inventory and audit| DB[(Shared PostgreSQL database)]
    Web -->|Allowlisted API requests with signed assertion| API[Private FastAPI service]
    API -->|SQLAlchemy: incidents, reports and history| DB
    API -->|Session and permission recheck; audit inserts| DB
    Model[Packaged model and matching evaluation] -->|Validated at startup| API
```

Next.js serves `/`, `/login`, `/dashboard`, and `/analytics`. Its `/api` route handlers own staff sign-in, session checks, inventory and administration; the allowlisted `/api/v1` gateway forwards incident and archive requests. FastAPI owns the incident workflow, and independently verifies the gateway assertion and current PostgreSQL-backed access. Both services use the same database so the Python service can write a report and its audit entry in one transaction. The API is not the public application boundary.

### Technology stack

| Technology | Purpose |
| --- | --- |
| Node.js 24, pnpm 11.25.0 | Web runtime and lockfile-based dependency management via Corepack. |
| Next.js 16, React 19, TypeScript, Tailwind CSS 4 | App Router, browser UI, typed client and server handlers, and styling. |
| Prisma 6, PostgreSQL 18 | Staff, sessions, inventory and audit persistence; versioned security migration. |
| Argon2id, `jose`, Zod | Password hashing, signed access and gateway tokens, strict web-side validation. |
| Python 3.13, uv, FastAPI, Uvicorn, Pydantic | Locked Python runtime, HTTP service and typed API validation. The Python package declares support for 3.12–3.13; the documented run path uses 3.13. |
| SQLAlchemy, psycopg, Alembic | API models, PostgreSQL driver and API schema migrations. |
| NumPy, pandas, scikit-learn, Matplotlib | Archive scoring at runtime (NumPy); offline study preparation, training and plots. |
| Ruff, pytest, ESLint, Node test runner, Playwright | Static analysis, API and artifact tests, web unit tests, and Chromium smoke checks. |
| Docker Compose, GitHub Actions | Optional container packaging and orchestration, and configured build/test workflows. |

### Repository layout

```text
.
├── .github/workflows/ci.yml   # Release checks
├── .env.example             # Root environment template
├── apps/web/                # Next.js application
│   ├── src/app/             # Landing, login, dashboard, analytics and route handlers
│   ├── src/components/      # Shared UI, navigation and research evaluation
│   ├── src/lib/             # API client, issue categories and security code
│   ├── public/              # Brand and campus artwork
│   ├── prisma/              # Security schema, migrations, grants and bootstrap seed
│   ├── tests/               # Node unit tests
│   ├── e2e/                 # Playwright workflow and access tests
│   └── pnpm-lock.yaml        # Web dependency lockfile
├── services/api/            # FastAPI service
│   ├── app/                 # Routes, models, gateway checks and archive scoring
│   ├── migrations/          # Alembic environment and revisions
│   ├── tests/               # API and gateway tests
│   └── alembic.ini           # Migration runner configuration
├── scripts/local.mjs        # Host setup, start and smoke commands
├── ml/                      # Offline archive study, configuration and artifact tests
├── artifacts/               # Packaged model, evaluation sidecar and saved study outputs
├── data/                    # Dataset acquisition instructions; raw files are untracked
├── docs/                    # API, security, deployment and historical study documentation
├── BRAIN.md/                # Planning templates and historical release notes
├── CAMPUSNETMIRROR_FINAL_PLAN.md  # Earlier research plan, not current requirements
├── docker-compose.yml       # Web/API services and migration/seed jobs
├── pyproject.toml           # Python dependencies and test configuration
├── uv.lock                   # Python dependency lockfile
└── README.md
```

## Run locally

### Prerequisites

- Windows or a Unix-like host with **Node.js 24**, **Corepack**, and **Python 3.13**. The launcher resolves `python` on Windows and `python3` on Unix; install uv for that interpreter (`python -m pip install uv==0.13.10`, or substitute `python3`).
- An existing **PostgreSQL 18** instance. Neither the host launcher nor Compose creates the database or login roles. Use a disposable database for demo and testing.
- Optional: Docker with Compose v2 for the container path, and Chromium for browser tests. The packaged application does not need the raw research archive or a GPU.

### 1. Prepare PostgreSQL and the environment

Create a dedicated database and migration owner (for example, `campusnet_migrator`). Create the separate login role **`campusnet_runtime`** and allow it to connect to the database. Do not give it schema ownership, DDL, role creation, or superuser privileges. The migrations and grant scripts set table privileges. All four database URLs must target the same database; use separate credentials for migration and runtime. See the [deployment runbook](docs/deployment.md).

For a fresh local instance, a PostgreSQL administrator can use the following in `psql`. Skip creation for roles or databases you have already provisioned. `\password` prompts for passwords without putting them in the command text.

```sql
CREATE ROLE campusnet_migrator LOGIN;
CREATE ROLE campusnet_runtime LOGIN;
\password campusnet_migrator
\password campusnet_runtime
CREATE DATABASE "CampusNetMonitor" OWNER campusnet_migrator;
GRANT CONNECT ON DATABASE "CampusNetMonitor" TO campusnet_runtime;
```

Copy the root [`.env.example`](.env.example) to `.env` (`cp .env.example .env` in a POSIX shell; `Copy-Item .env.example .env` in PowerShell). Replace all placeholder credentials. Keep the file local and untracked. Generate the two keys separately, for example by running `node -p "require('node:crypto').randomBytes(32).toString('hex')"` twice.

| Variable | Purpose / default |
| --- | --- |
| `AUTH_DATABASE_URL` | Prisma runtime DSN, `postgresql://…` with the least-privilege role. |
| `DATABASE_URL` | SQLAlchemy runtime DSN, `postgresql+psycopg://…` with the least-privilege role. |
| `AUTH_MIGRATION_URL`, `DATABASE_MIGRATION_URL` | Privileged migration DSNs for Prisma and Alembic respectively; retain the schemes used by their runtime counterparts. Do not supply migration credentials to long-running services. |
| `AUTH_RUNTIME_DB_ROLE` | Alembic runtime-grant target. Keep `campusnet_runtime` to match the Prisma grant script and Compose. |
| `AUTH_SIGNING_SECRET`, `GATEWAY_SECRET` | Distinct 32-byte keys, entered as 64 hexadecimal characters. The first signs browser access tokens; the second signs the internal assertion. |
| `INITIAL_ADMIN_EMAIL`, `INITIAL_ADMIN_PASSWORD` | Bootstrap account for an isolated setup. Use a unique password of at least 16 characters. Re-seeding does not reset an existing password. |
| `WEB_PUBLIC_ORIGIN`, `CORS_ORIGINS`, `API_INTERNAL_URL` | Canonical browser origin, API CORS allowance, and web-to-API address. The launcher derives them; Compose expects the browser origin to match its published web port and hardwires the API service address. |
| `WEB_PORT`, `API_PORT` | Default published ports `3000` and `8000`. The host launcher also accepts process-level `LOCAL_WEB_PORT` and `LOCAL_API_PORT` overrides. |
| `APP_ENV`, `DEMO_MODE` | The shipped host/Compose setup uses production settings and synthetic mode. The API refuses to start with demo mode disabled. |
| `REPORT_BUCKET_MINUTES`, `DEMO_WRITES_PER_MINUTE` | Non-maintenance grouping interval (60 minutes by default) and process-local FastAPI write cap (60/min by default). |
| `MODEL_VERSION`, `MODEL_DIR` | API artifact version (default `1.0.0`) and optional artifact directory override. If overridden, provide both model and matching evaluation. |
| `LOG_LEVEL`, `TRUSTED_CLIENT_IP_HEADER` | Compose API logging setting (default `info`); optional `x-campusnet-client-ip` forwarded address, only behind a trusted edge that strips incoming copies and sets its own value. |

### 2. Migrate, seed and build

From the repository root:

```sh
node scripts/local.mjs setup
```

This installs locked packages, generates Prisma Client, applies Prisma and Alembic migrations, grants runtime permissions, seeds the bootstrap admin and synthetic inventory when configured, and builds the standalone web application. FastAPI seeds its own synthetic incident fixtures and reporting locations on startup. The host launcher translates `host.docker.internal` from the example to `127.0.0.1`.

### 3. Start both services

```sh
node scripts/local.mjs start
```

Open the printed `http://localhost:3000` URL and sign in. Use the displayed **localhost** origin rather than mixing it with `127.0.0.1`: the same-origin policy and secure cookies depend on the configured browser origin. Next.js listens on loopback; the launcher also starts FastAPI on `127.0.0.1:8000` by default. Confirm web health at `/api/health`, and API readiness at `http://127.0.0.1:8000/ready`. To work on the frontend only, run `corepack pnpm dev` under `apps/web`; public pages can be developed in isolation, but protected routes require the web service's environment, migrated PostgreSQL and the private API. The full-stack launcher supplies that configuration from the root `.env`.

## Data model and operations

| Ownership | Records and purpose |
| --- | --- |
| Prisma `security` schema | `User`, `Session`, `RefreshToken`, `LoginBucket`; synthetic `Building`, `Device`, `Alert`, and `DeviceCommand` records; append-only `AuditLog`. |
| Alembic API migrations | `demo_locations`, `incidents`, `incident_groups`, `reports`, and `incident_events`; `model_versions` and `model_predictions` for the optional archive path; `gateway_assertions` for one-use assertion tracking. |

The [Prisma schema](apps/web/prisma/schema.prisma) and [Prisma migrations](apps/web/prisma/migrations) define the web-owned tables. The [SQLAlchemy models](services/api/app/db.py) and [Alembic revisions](services/api/migrations/versions) define the API tables. The API workflow expansion uses existing category string columns; it introduces no new schema migration. Hostel A is a reporting location seeded at API startup, not a managed access point.

1. Sign in as a Network Engineer or Super Admin and choose **Report an Issue**.
2. Select a synthetic location and one of `network_outage`, `power_outage`, `water_supply_issue`, or `hostel_maintenance`. The legacy network categories `slow_network`, `cannot_connect`, `weak_signal`, and `disconnects` are still accepted.
3. Submit a fictional description. For non-maintenance reports, the exact category and location within the same fixed UTC bucket share one incident. This is not a rolling window or a deduplication of report records, and a new report does not reopen a closed incident. Maintenance requires `hostel-a` and always creates its own ticket.
4. Review the new or linked ticket and add a note if needed. Advance `open → acknowledged → investigating → resolved → closed`; the API rejects skipped stages and stale transitions.
5. Use category and status filters to find related tickets. The server applies both before sorting and pagination.

## API reference

Use the browser-facing, same-origin URLs below. Data requests to FastAPI are internal and require a gateway assertion; do not call them directly from the browser. Authentication uses cookies established by `POST /api/auth/login` with `{ "email": "…", "password": "…" }`. Send `Content-Type: application/json` and the configured browser `Origin` for writes; a browser sets `Origin` itself. See the [API contract](docs/api.md), [FastAPI OpenAPI snapshot](docs/openapi.json) and [access rules](docs/security.md).

| Method | Browser path | Access and behaviour |
| --- | --- | --- |
| `POST` | `/api/auth/login`, `/api/auth/refresh`, `/api/auth/logout` | Same-origin authentication and session lifecycle; refresh and logout accept `{}`. |
| `GET` | `/api/auth/session` | Signed-in staff session and role. |
| `GET` | `/api/v1/dashboard/summary` | Staff; synthetic topology and stored counts. |
| `GET` | `/api/v1/incidents` | Staff; optional `category`, `status`, `sort=newest\|oldest`, `limit` (1–100) and `offset` (≥0). |
| `GET` | `/api/v1/incidents/{id}`, `/api/v1/reports/{id}` | Staff; details for a ticket or a single report. |
| `POST` | `/api/v1/reports` | Engineer/Admin; create a fictional report and return its linked ticket ID (`201`). |
| `POST`, `PATCH` | `/api/v1/incidents/{id}/status` | Engineer/Admin; advance one stage with `{ "status": "acknowledged" }` on an open ticket. Optional `note`. |
| `POST` | `/api/v1/incidents/{id}/notes` | Engineer/Admin; store `{ "note": "Fictional inspection recorded." }` as a timeline event (`201`). |
| `GET` | `/api/devices`, `/api/buildings`, `/api/alerts` | Staff; device addresses and firmware are omitted for Viewers. |
| `POST` | `/api/alerts/{id}/resolve`, `/api/devices/{id}/reboot` | Engineer/Admin; send `{}`. Reboot records a simulated command only. |
| `POST`, `DELETE` | `/api/devices`, `/api/devices/{id}` | Admin; create or retire a synthetic device, respectively. |
| `GET`, `POST` | `/api/admin/users` | Admin; list or provision accounts. |
| `PATCH` | `/api/admin/users/{id}/role`, `/api/admin/users/{id}/active` | Admin; change role or activity and revoke affected sessions. |
| `GET` | `/api/admin/audit` | Admin; read the staff audit trail. |
| `GET` | `/api/v1/models/active`, `/api/v1/models/active/evaluation` | Staff; inspect packaged historical model and held-out evaluation. |
| `POST` | `/api/v1/diagnoses` | Engineer/Admin; score an approved archived sample against a selected view mask for a **network** incident only (`201`). |

Submit a maintenance report:

```http
POST /api/v1/reports
Content-Type: application/json
Origin: http://localhost:3000
```

```json
{
  "location_id": "hostel-a",
  "category": "hostel_maintenance",
  "description": "Fictional example: the common-area door latch needs inspection."
}
```

Example `201 Created` response (IDs and timestamp are illustrative):

```json
{
  "id": "3f361f28-ae91-44aa-9a65-bff244ecb3ed",
  "incident_id": "768f9988-29a5-47f8-8f42-e88e819f9074",
  "location_id": "hostel-a",
  "category": "hostel_maintenance",
  "description": "Fictional example: the common-area door latch needs inspection.",
  "created_at": "2026-12-03T09:15:00Z",
  "is_demo": true
}
```

To review open maintenance tickets, use `GET /api/v1/incidents?category=hostel_maintenance&status=open&limit=25`. Access the returned incident by ID to see reports, notes, status history and any applicable historical predictions.

### Validation and security

- Staff passwords use Argon2id. Short-lived access tokens are held in Secure, HttpOnly, SameSite=Strict cookies; refresh rotates an opaque token whose digest is stored in PostgreSQL. Logout and account changes revoke sessions. The browser's role-dependent controls are not the enforcement boundary.
- Writes check origin and permissions. The private API verifies a short-lived, one-use gateway assertion and rechecks the actor. Audit entries for operational writes share the database transaction. Never put real student data, credentials, or device identifiers into synthetic descriptions or notes.
- Typical responses: `401` missing or invalid session; `403` wrong write origin or insufficient permission; `404` missing record; `409` invalid or stale transition; `413` payload over 8 KiB; `415` unsupported content type; `422` invalid input (including maintenance outside Hostel A); `429` throttled; `503` storage or scoring unavailable. Record `X-Request-ID` when present. Gateway- and API-generated errors need not use identical JSON bodies.

## Tests and checks

From the root, with the dependencies installed:

```sh
python -m uv sync --locked
python -m uv run ruff check .
python -m uv run pytest
```

The default pytest run uses temporary SQLite databases for API tests and saved artifacts for model tests. Coverage includes intake, grouping, distinct maintenance tickets, category/status filters, validation, lifecycle, artifact consistency and export scoring. Set `TEST_POSTGRES_URL` to enable PostgreSQL-dependent tests against a **disposable test database**; those tests run migrations and write records.

From `apps/web`:

```sh
corepack pnpm install --frozen-lockfile
corepack pnpm exec prisma generate
corepack pnpm lint
corepack pnpm typecheck
corepack pnpm test
corepack pnpm build
corepack pnpm exec playwright install chromium
```

The Node tests cover the API client's same-origin requests, refresh/retry behaviour, error presentation and the role matrix. To test only the landing page on a running local web instance, run `corepack pnpm exec playwright test e2e/workflow.spec.ts --grep '^landing'` with `SMOKE_URL` set if the web port differs from `3000`. For authenticated smoke tests, start an isolated stack and run `node scripts/local.mjs smoke` from the root or `corepack pnpm smoke` from `apps/web` with `SMOKE_URL`, `SMOKE_EMAIL`, and `SMOKE_PASSWORD`. The launcher derives the URL and can fall back to the bootstrap account. Browser smoke uses Chromium and writes synthetic records; do not run it against an operational database. [GitHub Actions](.github/workflows/ci.yml) defines automated release checks.

## Deployment

With the environment set and PostgreSQL reachable **from the containers**, run from the root:

```sh
docker compose config --quiet
docker compose up --build --wait --wait-timeout 120
docker compose run --rm auth-seed
```

Compose schedules Prisma/Alembic migration jobs before the services, exposes web/API ports on loopback, and leaves PostgreSQL provisioning to the operator. The seed job is separate. Do not expose the database publicly to make it reachable. Keep FastAPI private, use HTTPS at the public web edge, keep migration credentials separate, and inject runtime secrets through the deployment environment. Retain tested database backups and a compatible rollback image: an older application may not understand persisted infrastructure categories. The [deployment runbook](docs/deployment.md) describes health checks, TLS, private routing and recovery. This is guidance for staging, not evidence of a production rollout.

## Screenshots

- **Current public landing page:** screenshot not checked into the repository. Run the public smoke test with `LANDING_SCREENSHOT` set to an output path to capture it.
- **Staff workspace:** screenshot not checked in; sign in to an isolated demo instance to inspect the incident queue and report form.
- [Archived research landing preview](docs/deliverables/landing-16x9.png): earlier interface, **not** the current design or an indication of supported monitoring capabilities.

## Limitations and future work

- No instrument feeds, automatic outage detection, uptime calculations, hardware control, or integration with campus networks or facilities. Fixing a ticket's status does not change service conditions.
- The demo uses a shared staff queue and synthetic locations. Student self-service, separate facilities-specific roles, assignment, dispatch notifications, and service-level tracking are not implemented.
- Reporting depends on configured PostgreSQL, authorised staff accounts, and the matching packaged model and evaluation sidecar. Archive scoring is optional for staff to use, but the FastAPI startup check still requires those files. Its historical rankings do not provide fault validation for a campus incident. See the [model card](docs/model-card.md), [data card](docs/data-card.md), and [frozen protocol](docs/research-protocol.md).
- A production pilot would require approved data sources, explicit owner and retention policies, tested recovery, and independent accessibility, security and operational checks. The current tests do not establish those properties.
