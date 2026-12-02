# CampusNetMirror

CampusNetMirror is a staff-only incident workspace and applied ML study. The landing page (`/`) is public; device inventory, alerts, incident actions, analytics (`/analytics`), and archived telemetry inference are behind PostgreSQL-backed authentication and role-based permissions. The workspace uses synthetic campus fixtures, does **not** connect to campus equipment, and does not verify root cause.

## Architecture

```mermaid
flowchart LR
    User[Staff Browser] -->|HTTPS / Same-Origin| Web[Next.js 16 App & Auth Gateway]
    Web -->|Argon2id + HS256 Session / RBAC| PG[(PostgreSQL 18)]
    Web -->|15s Signed X-CampusNet-Assertion| API[FastAPI Incident & Inference API]
    API -->|SQLAlchemy / Alembic| PG
    API -->|SHA-256 Verified Load| Artifact[Versioned Model Artifact + Evaluation]
    ML[Offline ML Study Pipeline] -->|Train & Evaluate| Artifact
    Raw[GuifiSants Archive] -->|Chronological Split + 2h Embargo| ML
```

## Incident & Inference Workflow

```mermaid
flowchart TD
    A[Public Landing /] -->|Staff Sign In| B[/login - Argon2id + Session Cookie/]
    B --> C[/dashboard - Staff Workspace/]
    C --> D[Submit Synthetic Report]
    D -->|Deterministic Grouping| E[Incident Created / Updated]
    E --> F[Triage: open -> acknowledged -> investigating -> resolved -> closed]
    F --> G[Select Archived GuifiSants Sample + Modality Mask]
    G -->|POST /api/v1/diagnoses| H[Reconstruction Error vs Validation Threshold]
    H --> I[Provenance & Caveats Displayed - No Fabricated Scores]
    C --> J[/analytics - 7-Mask Held-Out Evaluation Table/]
```

## Self-Implementation & Local Setup

### Prerequisites
- **Node.js 24 LTS** (with `corepack` / `pnpm` pinned in `apps/web/package.json`)
- **Python 3.13** with **uv** (`0.13.x`)
- **PostgreSQL 18** (local instance or Docker)

### 1. Configure Environment
Copy `.env.example` to `.env` in the repository root and set your PostgreSQL connection URLs, 32-byte hex `AUTH_SIGNING_SECRET` / `GATEWAY_SECRET`, and bootstrap admin credentials (`INITIAL_ADMIN_EMAIL`, `INITIAL_ADMIN_PASSWORD`).

### 2. One-Command Setup & Start
From the repository root:

```sh
node scripts/local.mjs setup
node scripts/local.mjs start
```

`setup` installs JS/Python dependencies, generates the Prisma client, runs Prisma & Alembic migrations, applies least-privilege PostgreSQL runtime grants, seeds the bootstrap Super Admin and synthetic campus fixtures (`Engineering Block`, `Central Library`, `Student Centre`, `Engineering Lab Wing`), and builds the Next.js standalone app.

`start` launches the FastAPI service (`127.0.0.1:8000`) and Next.js server (`127.0.0.1:3000`). Open `http://localhost:3000`, sign in at `/login` with your configured bootstrap account, and use `/dashboard` or `/analytics`.

> For Docker Compose, alternate ports, migration roles, and rollback procedures, see the [deployment runbook](docs/deployment.md). Do not enter real student or campus network data.

## Study and Portfolio

The WITNESS link returned 404, so the study took the [documented plan fallback](docs/research-protocol.md) using licensed GuifiSants data and a documented gateway outage. This is **unsupervised event-window anomaly detection**, not multi-class fault diagnosis. Modality dropout improved mean AP in four of seven masks. With all views, average precision was **0.705 standard vs. 0.693 dropout**; the fixed dropout model flagged only **16 of 122** event-window captures at the validation-derived threshold. See the [model card](docs/model-card.md) for interpretation.

- [25-page report](docs/deliverables/campusnetmirror-report.pdf) · [11-slide presentation](docs/deliverables/campusnetmirror-slides.pdf) · [demo video](docs/deliverables/demo-walkthrough.mp4) · [walkthrough script](docs/demo-script.md)
- [16:9 landing page preview](docs/deliverables/landing-16x9.png)
- [Data acquisition](data/README.md) · [data card](docs/data-card.md) · [saved runs](artifacts/mesh-study/) · [robustness plot](artifacts/mesh-study/robustness.png)
- [Security architecture](docs/security.md) · [API contract and schema](docs/api.md) · [release verification](BRAIN.md/TASKS.md)

## Develop, Test, and Reproduce

From the project root:

```sh
uv sync --locked
uv run ruff check .
uv run pytest
```

Isolated Python tests use SQLite; set `TEST_POSTGRES_URL` to a **dedicated test database** to run the PostgreSQL integration tests.

Under `apps/web`:

```sh
corepack pnpm install --frozen-lockfile
corepack pnpm exec prisma generate
corepack pnpm lint
corepack pnpm typecheck
corepack pnpm test
corepack pnpm build
corepack pnpm exec playwright install chromium
corepack pnpm smoke
```

To reproduce the ML study from the pinned raw archive (per [data/README.md](data/README.md)) without overwriting the release model:

```sh
uv run python -m ml.campusnet.study --out artifacts/reproduced --artifact artifacts/reproduced/mesh-model.json
uv run python docs/build_portfolio.py
```

Browser E2E tests require `SMOKE_EMAIL`, `SMOKE_PASSWORD`, and a running stack (`node scripts/local.mjs smoke`). Report tables and figures are generated from the saved release run. Live campus integration remains out of scope.
