# CampusNetMirror

CampusNetMirror is an applied ML study and a private incident-review demo. It lets you file synthetic campus reports, review grouped incidents and technician actions, and run a measured anomaly model on separately sourced, archived telemetry. It does **not** monitor a live campus or verify root cause.

## Run the local release

With Docker Engine and Docker Compose v2:

```sh
docker compose up --build --wait --wait-timeout 120
```

Open <http://localhost:3000> for the landing page or <http://localhost:3000/dashboard> for incident review. **Analytics** opens held-out results for the active model. API: [health](http://localhost:8000/health), [readiness](http://localhost:8000/ready), [development docs](http://localhost:8000/docs). Everything published is bound to loopback. Use [the deployment runbook](docs/deployment.md) for alternate ports, configuration, migrations, and rollback. Do not enter real student or network data.

## Study and portfolio

The WITNESS link returned 404, so the study took the [documented plan fallback](docs/research-protocol.md) using licensed GuifiSants data and a documented gateway outage. This is **unsupervised event-window anomaly detection**, not multi-class fault diagnosis. Modality dropout improved mean AP in four of seven masks. With all views, average precision was **0.705 standard vs. 0.693 dropout**; the fixed dropout model flagged only **16 of 122** event-window captures at the validation-derived threshold. See the [model card](docs/model-card.md) for interpretation.

- [25-page report](docs/deliverables/campusnetmirror-report.pdf) · [11-slide presentation](docs/deliverables/campusnetmirror-slides.pdf) · [demo video](docs/deliverables/demo-walkthrough.mp4) · [walkthrough script](docs/demo-script.md)
- [16:9 landing page preview](docs/deliverables/landing-16x9.png)
- [Data acquisition](data/README.md) · [data card](docs/data-card.md) · [saved runs](artifacts/mesh-study/) · [robustness plot](artifacts/mesh-study/robustness.png)
- [API contract and schema](docs/api.md) · [release verification](BRAIN.md/TASKS.md)

## Develop and reproduce

Use Python 3.13, uv 0.13.10, and Node 24 with the package manager pinned in `apps/web/package.json`. From the project root:

```sh
uv sync --locked
uv run ruff check .
uv run pytest
uv run alembic -c services/api/alembic.ini upgrade head
uv run uvicorn app.main:app --app-dir services/api --port 8000 --no-access-log
```

The direct API defaults to SQLite; set `DATABASE_URL` to use PostgreSQL. Set `TEST_POSTGRES_URL` to a **dedicated test database** to run the PostgreSQL integration test. In a separate shell under `apps/web`:

```sh
corepack pnpm install --frozen-lockfile
corepack pnpm dev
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

Report tables and figures are generated from the saved release run. For a custom web port/origin, set `WEB_PUBLIC_ORIGIN` and `SMOKE_URL` to that same origin. The plan's optional localization, deep multimodal architectures, and live integration remain out of scope.
