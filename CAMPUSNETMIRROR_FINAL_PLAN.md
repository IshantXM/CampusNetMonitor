# CampusNetMirror — Final Project Plan

**Status:** Original plan with an executed dataset fallback. The superseding study protocol and go/no-go evidence are in [docs/research-protocol.md](docs/research-protocol.md); see [README.md](README.md) for the release.

**Project type:** Applied ML research study with a small product demonstration

**Primary audience:** ML Engineer, Applied Scientist, and AI Engineer reviewers

**Target deliverables:** Reproducible code, a 25-page report, and a 10–12-slide presentation

## 1. Project direction

CampusNetMirror is a campus IT incident-intelligence prototype. It helps an IT technician review a network incident, inspect supporting observations, and see a model's diagnosis with uncertainty. The project combines a focused research study with a thin application that makes the research understandable in a real workflow.

The research component is the main source of evidence. The dashboard is a demonstration surface; it is not evidence that the system monitors a real campus network. Unless real campus equipment is integrated and permission is obtained, campus locations, student complaints, and incident timelines shown in the demo are clearly identified as synthetic fixtures.

### One-sentence description

Campus IT staff can investigate simulated Wi-Fi incidents using a reproducible, multimodal fault-diagnosis pipeline that is evaluated under incomplete telemetry.

### Intended outcome

Demonstrate that the project owner can:

- Define and investigate an applied ML question with a careful experimental protocol.
- Build reproducible data, training, and inference software.
- Integrate model output into a usable incident-review workflow.
- Explain the system's limitations and distinguish measured evidence from simulated demo content.

## 2. Research focus

### Candidate title

**Robust Wi-Fi Fault Diagnosis under Incomplete Telemetry: A Reproducible Multimodal Study**

### Research question

**How does missing operational telemetry affect Wi-Fi fault diagnosis, and can training with modality dropout improve diagnosis robustness compared with standard multimodal training?**

Treat this as a candidate research question until the related-work review and dataset audit are complete. A 2026 Wi-Fi fault-diagnosis preprint describes a benchmark with more than 10,000 samples, multiple network scenarios, four modalities, and 11 fault types. It also reports that multimodal gains vary by fault type. This makes missing-input robustness and detailed per-fault analysis useful directions to investigate, while making it essential to distinguish this project from the benchmark's existing experiments. [Zhang et al., *Toward Realistic Wi-Fi Fault Diagnosis: A Multi-Modal Benchmark* (2026 preprint)](https://arxiv.org/abs/2605.22008)

### Planned contribution

Run a controlled comparison of standard training and modality-dropout training under defined missing-modality test conditions. Report overall results, fault-by-fault results, and cases where missing inputs cause failures. The study should establish whether the proposed training change helps on the selected dataset and evaluation protocol; it should not assume that it will.

### Research tasks

1. **Dataset and split audit:** document samples, labels, scenarios, modality availability, duplicate risks, and usable capture/run identifiers.
2. **Baseline reproduction:** reproduce at least one simple baseline and, when feasible, a reported benchmark baseline under a documented setup.
3. **Robustness experiment:** compare standard training with modality-dropout training on the same held-out records under the same missing-input patterns.
4. **Ablation and error analysis:** measure the contribution of each input modality and inspect per-class errors.

### Scope decision

- Primary prediction task: fault-type classification on the benchmark's labeled fault samples, following the benchmark's task definition where possible.
- Supporting task, if time permits: normal-versus-fault detection.
- Primary input candidates: performance metrics, packet/flow traces, and monitoring logs, subject to the dataset audit.
- Warning/event inputs are excluded from the primary model until checked for direct label leakage or rule-generated cues. They may be reported separately as an ablation or reference modality.
- Fault localization, a graph neural network, a CNN coverage model, student-report text classification, and model distillation are extensions, not first-release requirements.

## 3. Data strategy and feasibility gate

### Preferred dataset

First investigate the WITNESS Wi-Fi fault-diagnosis dataset described by the 2026 preprint. Before implementation, confirm that the dataset can actually be downloaded, its license permits the planned use, labels and modality files are documented, and its split or capture identifiers support a defensible evaluation. Record the exact dataset version and citation.

The benchmark paper is a recent preprint, so the report must label it accurately and review its methods and limitations. Do not claim novelty for multimodal Wi-Fi fault diagnosis generally. State the narrower question and show how the experiment differs from prior work.

### Week-one go/no-go gate

Proceed with the proposed classification study only after confirming:

- Dataset files and documentation are accessible.
- License and attribution requirements are clear.
- Labels map to a task that can be evaluated without inventing ground truth.
- There are identifiers or a reasonable grouping strategy to reduce train/test leakage.
- At least one baseline can run on the available hardware.

If this gate fails, revise the study before building the UI. A production wireless-mesh dataset is a possible alternative for an **unsupervised anomaly-detection** question; it contains node metrics and topology but reports a known gateway-failure event, so it does not automatically support the same multi-class supervised task. [Cerdà-Alabern et al., production wireless mesh dataset (2023)](https://pmc.ncbi.nlm.nih.gov/articles/PMC10336394/)

### Data integrity rules

- Keep raw data unchanged and track preprocessing separately.
- Split by capture, session, or fault-injection run when identifiers allow; never randomly split near-duplicate windows across train and test without analysis.
- Fit scalers, imputers, feature selection, and other learned preprocessing on training data only.
- Save split manifests and random seeds.
- Track label changes and require evidence for any correction.
- Do not use synthetic demo reports as training labels or imply they are paired with real dataset samples.
- Record the source, license, version, preprocessing, exclusions, and known limitations.

## 4. System shape

Keep the first implementation small enough to complete, inspect, and explain.

```mermaid
flowchart LR
    Dataset[Research dataset] --> Prep[Python preprocessing]
    Prep --> Train[Baselines and robustness experiments]
    Train --> Artifact[Versioned model artifact]
    Artifact --> API[Inference API]
    API --> UI[Incident review demo]
    Fixtures[Synthetic campus and incident fixtures] --> UI
```

### Research pipeline

- Python for loading, auditing, preprocessing, training, evaluation, plotting, and inference.
- One classical baseline and one main multimodal model. Add other architectures only when they answer a research question.
- Configuration files for dataset paths, split IDs, model settings, and experiment conditions.
- Saved metrics and predictions so report tables can be regenerated from experiment outputs.
- Clear separation between dataset-derived records and demo fixtures.

### Product demonstration

- Small incident list and incident-detail view.
- A synthetic campus map/topology and synthetic student complaint examples, labeled as demo data.
- One example inference using a dataset-derived or approved sample, with provenance shown.
- Diagnosis, confidence or calibrated score where supported, input availability, and evidence used.
- Technician action such as acknowledge, add a note, or mark the demo incident resolved.

### Recommended stack

- **Frontend:** Next.js 16.x App Router (Active LTS), React version selected by the Next.js scaffold, TypeScript, Tailwind CSS; Node.js 24 LTS; `pnpm`.
- **API and application logic:** Python 3.12, FastAPI, Pydantic 2, SQLAlchemy 2, Alembic; `uv`.
- **Research:** Python 3.12, NumPy, pandas, scikit-learn, and stable PyTorch only if the main sequence/deep model justifies it.
- **Persistence:** PostgreSQL 18.7 for incidents, reports, events, and predictions; raw research data remains in local ignored data folders or approved object storage.
- **Packaging:** `uv.lock` and `pnpm-lock.yaml` committed; Docker Compose for local services. Pin container images and dependency versions; avoid floating `latest` tags.
- **Testing and quality:** pytest, Ruff, frontend unit tests, Playwright smoke path, and GitHub Actions CI.
- **Deferred:** Redis, WebSockets, Kafka, Kubernetes, multi-tenant authentication, Prometheus/Grafana, and live campus hardware integrations.

The major lines above are the recommendation as of December 1, 2026; exact patch versions are locked during scaffolding after compatibility is checked against the dataset, hardware, and hosting target. Next.js 16 is Active LTS; Next.js documents Node 20.9 as the minimum and Node 24 is an LTS line. Python 3.12 remains in security support and is selected for broad ML ecosystem compatibility. PostgreSQL 18 is a supported, established major line; use the current 18.x patch. Use stable rather than nightly PyTorch and generate the install command for the actual OS/CPU/GPU combination. [Next.js support policy](https://nextjs.org/support-policy), [Next.js installation requirements](https://nextjs.org/docs/app/getting-started/installation), [Node.js releases](https://nodejs.org/en/about/previous-releases), [Python releases](https://www.python.org/downloads/), [PostgreSQL version policy](https://www.postgresql.org/support/versioning/), [PyTorch installation selector](https://pytorch.org/get-started/locally/), [uv lockfiles](https://docs.astral.sh/uv/concepts/projects/layout/).

## 5. Experimental design

### Comparisons

1. Majority-class baseline.
2. A simple classical model such as logistic regression or random forest.
3. Standard multimodal training with the selected modalities.
4. The same model and data protocol with modality-dropout training.

Use an apples-to-apples comparison: same held-out records, preprocessing rules, and metrics. If reproducing an existing benchmark method, document differences that prevent exact reproduction.

### Missing-modality conditions

- All selected modalities available.
- Each selected modality removed individually.
- A small number of defined multi-modality removal conditions, chosen before final testing.
- Missingness during training via modality dropout versus standard training.

Avoid an unmanageably large grid. Define the conditions in advance and ensure each result is generated from the same test sample set where possible.

### Metrics and reporting

- Primary metric: macro-F1 for imbalanced fault labels.
- Supporting metrics: balanced accuracy, per-class precision/recall/F1, confusion matrix, and model size/inference latency for the engineering view.
- Repeat stochastic runs with multiple seeds when practical; report mean and spread, not just the best run.
- Report training/inference setup and computational limits.
- Include negative, mixed, and inconclusive results.
- Do not set a target score or write a result before experiments have been run.

### Validity checks

- Look for duplicate samples, group leakage, label-derived features, and event fields that encode the injected fault.
- Keep test data out of preprocessing fit and hyperparameter selection.
- Use a validation set for model selection; reserve the test set for final comparisons.
- Inspect errors by fault class and scenario, not just aggregate score.
- Treat results on one testbed/dataset as evidence about that dataset, not proof of performance on the user's college network.

## 6. Role evidence and deliverables

| Target role | Evidence this project should contain |
|---|---|
| Applied Scientist | Research question, literature positioning, hypotheses if justified, split protocol, baselines, ablations, uncertainty/variation, per-class error analysis, limitations, reproducible results |
| ML Engineer | Data/training/inference code separation, validation, configuration, saved model version, tests for preprocessing and API behavior, repeatable setup, latency measurement, failure handling |
| AI Engineer | A model-backed incident workflow, structured output, evidence surfaced to users, fallback/unknown state, evaluation of output quality, demo walkthrough |

Do not try to prove all three roles by listing tools. Make the work inspectable: include the report, code, experiment outputs, demo, and a concise README that connects them.

### Portfolio package

- Git repository with setup instructions and reproducibility commands.
- 25-page report and 10–12-slide presentation.
- Small demo and a short screen recording.
- Experiment configuration, split manifest, metrics, plots, and error-analysis examples.
- Model card/data note describing intended use, provenance, limitations, and demo-only content.
- Clear note that there is no live campus network integration unless one is actually completed.

## 7. Delivery phases

Estimated schedule: eight weeks, adjustable to the actual submission date.

| Phase | Work | Exit evidence |
|---|---|---|
| 0. Shape the question | Literature scan, confirm dataset and license, refine research question | One-page protocol and go/no-go decision |
| 1. Audit the data | Load files, inspect labels/modalities, check missingness and duplicates, establish split groups | Data audit report and saved split manifest |
| 2. Build baselines | Reproducible preprocessing and baseline results | Baseline script and first results table |
| 3. Run the study | Standard vs modality-dropout training; predefined missing-input conditions | Complete experiment records and results plots |
| 4. Analyze | Ablation, per-fault metrics, failure inspection, validity review | Error-analysis section with concrete examples |
| 5. Productize a thin slice | Inference interface and incident review demo | Demo uses real inference outputs and labeled fixtures |
| 6. Report and present | Write report, build slides, rehearse questions | Final report, slides, demo recording, reproducibility check |

If time shrinks, cut extra model families and product polish before cutting data validation, leakage checks, the main comparison, or the limitations section.

## 8. 25-page report plan

This is a 25-page allocation including cover and references. Follow the institution's formatting rules if it counts front matter, references, or appendices differently.

| Page(s) | Section | Contents |
|---|---|---|
| 1 | Cover | Title, author, institution, date |
| 2 | Abstract | Problem, dataset, method, measured results, limitation |
| 3 | Contents and lists | Contents, figures/tables, abbreviations |
| 4–5 | Introduction | Campus Wi-Fi operations, fault diagnosis challenge, motivation |
| 6 | Aim and questions | Research question, objectives, scope, contributions |
| 7–9 | Background and related work | Wi-Fi diagnosis, telemetry modalities, datasets, multimodal methods, gap |
| 10 | System concept | Research pipeline and incident-demo boundary |
| 11–12 | Dataset | Source, labels, scenarios, modality inventory, access/license, limitations |
| 13 | Data audit | Class balance, missingness, duplicates, exploratory analysis |
| 14–15 | Method | Preprocessing, split protocol, baselines, main model, modality dropout |
| 16 | Experimental protocol | Conditions, metrics, seeds, hardware, leakage controls |
| 17–18 | Results | Main comparison, missing-modality conditions, per-class results |
| 19 | Ablations | Modality effects and selected sensitivity analysis |
| 20 | Error analysis | Confusions, representative failures, interpretation |
| 21 | Engineering implementation | Pipeline, API, demo, tests, reproducibility |
| 22 | Discussion | What results suggest; comparison to prior work |
| 23 | Limitations and ethics | Dataset transfer, simulated UI data, operational boundaries |
| 24 | Conclusion and future work | Findings, contribution, next research steps |
| 25 | References | Consistent citation style; move to extra pages if required |

Keep results pages empty of claims until the experiments run. If the results are mixed, explain what was learned rather than dressing them up.

## 9. 10–12-slide presentation plan

Target 11 slides; add slide 12 only if the result breakdown needs more space.

1. **Title:** CampusNetMirror and the research focus.
2. **Problem:** Why network fault diagnosis is difficult for campus IT.
3. **Research question:** What missing telemetry changes and what you test.
4. **Related work:** Dataset and prior benchmark; precise gap under investigation.
5. **Project overview:** Data → experiments → inference → incident review demo.
6. **Dataset:** Source, labels, modalities, sample limitations.
7. **Method:** Baselines, main model, modality-dropout approach.
8. **Evaluation protocol:** Splits, leakage controls, metrics, missing-input conditions.
9. **Results:** Main measured comparison, one clear plot/table.
10. **Errors and limitations:** Per-fault errors, data boundary, real-world transfer limits.
11. **Conclusion:** What the evidence supports and next steps.
12. **Optional:** Detailed ablation/error case if one slide cannot fit it clearly.

## 10. Definition of done

The project is ready to present when:

- The dataset and license are documented, or the plan is revised to a valid alternative.
- The research question and evaluation protocol are written down before final test evaluation.
- At least one baseline and the main planned comparison have actual, saved results.
- Tables and figures can be traced to code and experiment outputs.
- The demo distinguishes fixtures from real dataset-derived inference.
- The inference path handles invalid or missing inputs without fabricating a diagnosis.
- The report and slides agree with the code and measured outputs.
- Limitations and any unavailable checks are stated honestly.
- A clean setup or reproduction procedure is documented and attempted.

## 11. Risks and decisions to revisit

| Risk | Response |
|---|---|
| Preferred dataset is unavailable or terms do not fit | Use the week-one gate; select a task supported by the available labels |
| Existing benchmark already answers a broad version of the question | Narrow the contribution; do not claim unsupported novelty |
| Data leakage inflates metrics | Split by capture/run where possible; inspect feature provenance and duplicate records |
| Warning events reveal fault labels | Exclude from the primary model until checked; report separately |
| Too much backend work delays the research | Keep the first product layer thin and local |
| Synthetic data is mistaken for campus evidence | Label fixtures and simulated telemetry in UI, report, slides, and demo |
| Results do not improve with modality dropout | Report the result; explain conditions and failure patterns |

## 12. Starter references

- Zhang, J. et al. (2026). *Toward Realistic Wi-Fi Fault Diagnosis: A Multi-Modal Benchmark*. arXiv preprint. https://arxiv.org/abs/2605.22008
- Cerdà-Alabern, L., Iuhasz, G., & Gemmi, G. (2023). *Dataset for anomaly detection in a production wireless mesh community network*. https://pmc.ncbi.nlm.nih.gov/articles/PMC10336394/
- Expand this list during the literature review. Cite the dataset's own papers and documentation, plus primary studies that directly motivate the selected model and missing-modality protocol.

---

## 13. Detailed architecture

### Deployment view

```mermaid
flowchart LR
    Browser[Browser / Next.js UI] -->|HTTPS JSON| API[FastAPI application]
    API -->|SQL| DB[(PostgreSQL 18)]
    API --> Domain[Report and incident services]
    API --> Inference[Inference module]
    Inference --> Artifact[Versioned model artifact + metadata]
    Train[Offline research pipeline] --> Artifact
    Train --> Metrics[Experiment results / plots]
    Fixtures[Seeded synthetic demo campus] --> DB
```

There are three deployable services locally: `web`, `api`, and `db`. Training and evaluation run as one-off Python commands, not as a permanent fourth service. The API loads a selected model artifact at startup and serves predictions; it never trains a model inside a user request. No Redis, worker, event bus, or WebSocket is needed for the first release.

### Component responsibilities

| Component | Owns | Does not own |
|---|---|---|
| Next.js web app | Dashboard, report form, incident list/detail, accessible loading/error states | Model logic, database credentials, trusted authorization decisions |
| FastAPI API | Input validation, report/incident use cases, API contracts, inference call, structured logs | Training, direct control of campus network equipment |
| Research package | Data validation, split creation, preprocessing, training, metrics, error analysis | User-facing incident lifecycle |
| PostgreSQL | Durable demo reports, incidents, status events, prediction records | Raw public dataset dumps or secrets |
| Model artifact directory | Versioned approved model, preprocessing metadata, label map, model card | User uploads or artifacts downloaded from untrusted sources |

### Request lifecycle: incident diagnosis

1. Browser loads incident details through the API.
2. Technician requests diagnosis or opens a precomputed result.
3. API validates the payload and checks required input shape/ranges.
4. Inference layer verifies model version and modality availability, applies the exact saved preprocessing, and produces scores.
5. API stores a prediction record linked to the incident, including model version, available modalities, timestamp, and output scores.
6. UI shows the predicted class, calibrated confidence only if calibration was evaluated, and data provenance/limitations.
7. Technician makes the operational decision; the model does not automatically change network settings or claim verified root cause.

### Request lifecycle: student report to demo incident

1. Student submits a synthetic demonstration report.
2. API validates location, category, and text length, then stores it.
3. A deterministic grouping service groups reports by building, floor, category, and a configured time bucket.
4. The service creates or reuses one incident using a database uniqueness constraint or transaction.
5. IT view shows the associated reports. A separate telemetry sample can be selected for model inference.

The report grouping workflow is a product demonstration. It is not a research result and does not imply that the network dataset contains those student reports. Keep the two data sources explicitly separate in records and screens.

## 14. API and data contracts

Base path: `/api/v1`. FastAPI should expose generated OpenAPI documentation in development and a documented schema in the repository. Initial endpoints:

| Method and path | Purpose |
|---|---|
| `GET /health` | Liveness check; no secret/config dump |
| `GET /api/v1/dashboard/summary` | Current demo incident and node summary |
| `GET /api/v1/incidents` | Filter/sort incident list |
| `GET /api/v1/incidents/{incident_id}` | Incident, reports, events, predictions |
| `POST /api/v1/reports` | Validate and create a demo report |
| `GET /api/v1/reports/{report_id}` | Retrieve one report |
| `POST /api/v1/incidents/{incident_id}/status` | Apply an allowed state transition and add event |
| `POST /api/v1/diagnoses` | Run a model prediction for a supplied/sample telemetry input |
| `GET /api/v1/models/active` | Return model name/version/task and limitations |

### Diagnosis request (conceptual)

```json
{
  "incident_id": "demo-inc-001",
  "sample_id": "dataset-sample-reference",
  "modalities": {
    "metrics": {"latency_ms": 124.0, "packet_loss": 0.08},
    "traces": null,
    "logs": {"cpu_pct": 82.0, "memory_pct": 71.0}
  }
}
```

The eventual schema must match the chosen dataset/model. Do not invent feature fields before its audit. Prefer `sample_id` referencing approved locally available sample data for a controlled demo; do not accept arbitrary uploaded model artifacts.

### Diagnosis response (conceptual)

```json
{
  "prediction_id": "pred-uuid",
  "model": {"name": "campusnet-fault-model", "version": "0.1.0"},
  "task": "fault_type_classification",
  "predicted_label": "label-from-trained-model",
  "scores": [{"label": "label-a", "score": 0.61}],
  "available_modalities": ["metrics", "logs"],
  "missing_modalities": ["traces"],
  "limitations": ["Evaluation uses the cited testbed dataset; this is not live campus monitoring."]
}
```

Never return fake probabilities or a confident diagnosis when input validation or inference fails. Return a useful error with a request ID and a recoverable UI state.

### Core relational entities

| Entity | Important fields |
|---|---|
| `demo_locations` | id, building, floor, display name; synthetic fixtures only |
| `reports` | id, location_id, category, description, created_at, status, `is_demo` |
| `incidents` | id, location_id, category key, status, priority, created_at, updated_at, `is_demo` |
| `incident_reports` | incident_id, report_id; unique pair constraint |
| `incident_events` | id, incident_id, actor_label, event_type, note, created_at |
| `model_versions` | id, semantic version, task, artifact path/checksum, training metadata, active flag |
| `model_predictions` | id, incident_id nullable, model_version_id, sample reference, inputs-present metadata, scores JSON, created_at |

Use UUID identifiers, UTC timestamps, foreign keys, indexes for incident status/time and report location/time, and transactions for incident creation/status changes. Do not store real student identity data. The research dataset should be mounted locally or stored in approved object storage; it does not belong in the relational database.

### Incident states

`open → acknowledged → investigating → resolved → closed`. Record each transition in `incident_events`. Reject invalid transitions with a client-readable `409` response. Reopening can be added if required by the demo, with an explicit event.

## 15. Repository layout

```text
campus-net-mirror/
├── apps/
│   └── web/
│       ├── app/                    # Next.js routes/layouts
│       ├── components/             # dashboard, incidents, forms
│       ├── lib/api-client.ts       # typed API client
│       └── types/                  # generated/shared API types
├── services/
│   └── api/
│       ├── app/api/v1/             # route handlers
│       ├── app/domain/             # incident/report rules
│       ├── app/inference/          # model loader and predict adapter
│       ├── app/db/                 # SQLAlchemy models/session
│       ├── migrations/             # Alembic migrations
│       └── tests/
├── ml/
│   ├── campusnet/data/             # schema, validation, split creation
│   ├── campusnet/features/         # train-only preprocessing
│   ├── campusnet/models/           # baselines and main model
│   ├── campusnet/evaluation/       # metrics, ablations, error analysis
│   ├── configs/                    # experiment YAML/TOML
│   └── scripts/                    # audit/train/evaluate/export commands
├── data/
│   ├── README.md                   # acquisition instructions only
│   ├── raw/                        # ignored; never commit dataset dumps
│   ├── processed/                  # ignored or reproducibly generated
│   └── splits/                     # non-sensitive split manifests
├── artifacts/                     # model files; commit only small approved demo model
├── docs/
│   ├── research-protocol.md
│   ├── data-card.md
│   ├── model-card.md
│   ├── api.md
│   └── demo-script.md
├── infra/                          # compose and deployment config
├── docker-compose.yml
├── .env.example
├── README.md
└── pyproject.toml / pnpm-workspace.yaml
```

Keep raw data, `.env`, credentials, user-provided files, and large generated artifacts out of Git. Include scripts and data acquisition instructions so a reviewer can reproduce the processing without copying restricted data into the repository.

## 16. Configuration, observability, and security

### Configuration

- `DATABASE_URL` — local/deployment database connection, secret in deployment.
- `MODEL_DIR` — mounted model directory.
- `MODEL_VERSION` — active artifact version.
- `CORS_ORIGINS` — explicit allowed web origins.
- `APP_ENV` — development/test/production behavior.
- `LOG_LEVEL` — structured logging level.
- `DEMO_MODE` — enables seeded synthetic content; never silently labels demo data as real.

Commit only `.env.example` with placeholder values. Validate required configuration at startup and fail with a clear message that excludes secret values.

### Security/privacy baseline

- No real student, staff, credential, or campus network data in the public demo.
- Use length/range/schema validation for all API inputs; bound text length and list sizes.
- CORS allowlist; parameterized ORM queries; no stack traces or secrets in API errors.
- Rate-limit public report/diagnosis routes if deployed publicly.
- Do not expose arbitrary file paths or model loading/upload endpoints.
- Keep inference prediction advisory; no automatic network changes.
- Use authentication only if real private data or privileged operations are introduced. A demo role switch is presentation behavior, not authorization.
- Load model artifacts only from trusted, versioned project artifacts. scikit-learn documents that pickle/joblib formats can execute code when loaded; use trusted artifacts and pinned training/runtime dependencies, or an evaluated safer export such as ONNX/skops when compatible. [scikit-learn model persistence security guidance](https://scikit-learn.org/stable/model_persistence)

### Logging and health

Log request ID, route, latency, status, model version, and error category. Avoid logging report descriptions, raw traces, or personal data. Provide `/health` for process liveness and a separate readiness check that verifies database and model availability without returning internal details.

## 17. Local setup, CI, and deployment plan

### Planned local services

Docker Compose starts PostgreSQL, FastAPI, and Next.js. Seed only synthetic demo records. The research environment can run outside Compose using `uv` to access local ignored dataset files and selected compute. Follow the official PyTorch installer for the actual CPU/GPU and OS combination, then record the exact install command and package lock. [PyTorch official installation selector](https://pytorch.org/get-started/locally/). Docker Compose is the intended mechanism for defining and running the small multi-container local environment. [Docker Compose documentation](https://docs.docker.com/compose/)

### Planned command registry (verify after scaffolding)

These are candidate commands, not checks already run:

| Operation | Candidate command | Expected evidence |
|---|---|---|
| Python install | `uv sync --locked` | Reproducible locked environment |
| Data audit | `uv run python -m campusnet.scripts.audit --config ml/configs/default.yaml` | Saved audit summary |
| Train | `uv run python -m campusnet.scripts.train --config ml/configs/default.yaml` | Versioned artifact and run metadata |
| Evaluate | `uv run python -m campusnet.scripts.evaluate --config ml/configs/default.yaml` | JSON/CSV metrics and plots |
| Python tests/lint | `uv run pytest` and `uv run ruff check .` | Passing tests and lint |
| Web install/check | `pnpm install --frozen-lockfile`, `pnpm lint`, `pnpm build` | Reproducible build |
| Local stack | `docker compose up --build` | UI, API, and DB healthy |
| API docs | `http://localhost:8000/docs` | OpenAPI schema and route review |

Replace candidate commands with actual project commands once files exist. Record environment, exact result, and date in `BRAIN.md/TECH_STACK.md` and `BRAIN.md/TASKS.md`.

### CI gates

On every pull request: Python lint and unit tests, frontend lint/typecheck/build, API schema tests, and dependency lockfile consistency. Add a small deterministic smoke dataset that contains no restricted or personal data. Do not run full model training in CI unless it is small, deterministic, and affordable.

### Deployment

1. Reproduce locally with Compose and seeded data.
2. Build immutable frontend/API images; deploy API with model artifact mounted or bundled and a managed PostgreSQL database only if an online demo is needed.
3. Configure secrets outside source control and restrict CORS to the deployed UI.
4. Apply database migrations before serving traffic.
5. Smoke-test health, report creation, incident view, and one known inference sample.
6. Document the URL, build/commit, model version, demo-mode status, and known limits.

Public hosting is optional. Confirm current provider limits and costs at deployment time; local Compose is sufficient for a reproducible project demonstration.

## 18. Test and acceptance plan

| ID | Area | Acceptance evidence |
|---|---|---|
| AC-DATA-01 | Data | Audit script reports shape, labels, missingness, and exclusions for a pinned dataset snapshot |
| AC-DATA-02 | Leakage | Split manifests have no overlapping group IDs across train/validation/test when group IDs exist |
| AC-ML-01 | Baseline | Baseline metrics are generated from the frozen split and saved with config/seed |
| AC-ML-02 | Robustness | Standard and modality-dropout systems are evaluated on identical held-out samples and documented missing-input conditions |
| AC-API-01 | Inference | Valid payload returns schema-valid output with model version and modality availability |
| AC-API-02 | Failure | Invalid/missing required input returns actionable error; no fabricated prediction is saved |
| AC-INC-01 | Lifecycle | Valid status changes create event history; invalid transitions are rejected |
| AC-UI-01 | Demo provenance | Synthetic fixtures and dataset-derived predictions are visibly distinguished |
| AC-REPRO-01 | Setup | Clean setup and documented commands reproduce the demo and selected experiment outputs |
| AC-REPORT-01 | Claims | Every reported metric is traceable to a saved run; no unrun or synthetic result is presented as measured |

## 19. Revised milestone checklist

| ID | Task | Exit condition |
|---|---|---|
| TASK-001 | Freeze question and scope | Research protocol draft and dataset go/no-go decision |
| TASK-002 | Audit data and license | Data card, schema, split plan, leakage/label audit |
| TASK-003 | Build preprocessing and baseline | Deterministic baseline with saved outputs |
| TASK-004 | Implement main model and dropout method | Configurable training and missing-modality evaluation |
| TASK-005 | Complete analysis | Ablations, per-class metrics, error cases, validity discussion |
| TASK-006 | Build API and persistence | Versioned inference endpoint and incident/report workflow |
| TASK-007 | Build UI demo | Dashboard accurately displays provenance and limitations |
| TASK-008 | Verification and CI | Documented tests/build/smoke results, no claimed unrun checks |
| TASK-009 | Report and presentation | 25-page report and 10–12 slides consistent with evidence |
| TASK-010 | Portfolio handoff | README, demo recording, model/data cards, reproducibility steps |

## 20. Optional extensions (only after core acceptance)

1. **Technician explanation feature:** generate a concise explanation from structured model output and telemetry evidence. Start with a deterministic template. Add an LLM only if useful; evaluate supported-claim accuracy and unsupported statements on a small reviewed set. Keep the LLM from inventing evidence or presenting the model output as confirmed root cause.
2. **Model compression/distillation:** only if the multimodal model is meaningfully expensive and a smaller student has a measurable use case.
3. **Graph/topology reasoning:** only if the selected data and research question support graph labels and a leakage-aware evaluation.
4. **Real campus integration:** only with authorization, device access, privacy review, and a separate operational plan.

**Planning note:** This plan is detailed enough to guide implementation, but remains revisable. Exact package patches, dataset paths, and acceptance measurements are finalized after environment and data access are checked. No application code, model results, or validation outcomes are implied here.
