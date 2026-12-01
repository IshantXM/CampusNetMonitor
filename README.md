# CampusNetMirror

CampusNetMirror is a staff-only incident workspace and applied ML study. The landing page is public; device inventory, alerts, incident actions and archived telemetry are behind PostgreSQL-backed authentication and permissions. The workspace uses synthetic campus fixtures, does **not** connect to campus equipment, and does not verify root cause.

## Run the local release

Configure the ignored root `.env` for an existing PostgreSQL database using [.env.example](.env.example). Under Node 24 and Python 3.13 with uv:

```sh
node scripts/local.mjs setup
node scripts/local.mjs start
```

Open `http://localhost:3000`, sign in at `/login` with the bootstrap account configured in `.env`, then use `/dashboard` for incident review. **Analytics** opens held-out results for the active model. For alternate ports, Docker Compose, migration roles and rollback, see the [deployment runbook](docs/deployment.md). Do not enter real student or campus network data.

## Study and portfolio

The WITNESS link returned 404, so the study took the [documented plan fallback](docs/research-protocol.md) using licensed GuifiSants data and a documented gateway outage. This is **unsupervised event-window anomaly detection**, not multi-class fault diagnosis. Modality dropout improved mean AP in four of seven masks. With all views, average precision was **0.705 standard vs. 0.693 dropout**; the fixed dropout model flagged only **16 of 122** event-window captures at the validation-derived threshold. See the [model card](docs/model-card.md) for interpretation.

- [25-page report](docs/deliverables/campusnetmirror-report.pdf) · [11-slide presentation](docs/deliverables/campusnetmirror-slides.pdf) · [demo video](docs/deliverables/demo-walkthrough.mp4) · [walkthrough script](docs/demo-script.md)
- [16:9 landing page preview](docs/deliverables/landing-16x9.png)
- [Data acquisition](data/README.md) · [data card](docs/data-card.md) · [saved runs](artifacts/mesh-study/) · [robustness plot](artifacts/mesh-study/robustness.png)
- [Security architecture](docs/security.md) · [API contract and schema](docs/api.md) · [release verification](BRAIN.md/TASKS.md)

## Develop and reproduce

Use Python 3.13, uv 0.13.10, and Node 24 with the package manager pinned in `apps/web/package.json`. From the project root:

```sh
uv sync --locked
uv run ruff check .
uv run pytest
```

The running application requires PostgreSQL. The isolated Python tests can use SQLite; set `TEST_POSTGRES_URL` to a **dedicated test database** for their PostgreSQL integration case. Under `apps/web`:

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

After downloading the pinned raw archive per `data/README.md`, reproduce results without overwriting the release model:

```sh
uv run python -m ml.campusnet.study --out artifacts/reproduced --artifact artifacts/reproduced/mesh-model.json
uv run python docs/build_portfolio.py
```

Browser tests need `SMOKE_EMAIL`, `SMOKE_PASSWORD` and a running smoke instance. Set `SMOKE_URL` when using a custom port and use an isolated database for the mutation suite. Report tables and figures are generated from the saved release run. Live integration remains out of scope.
