# Technology Stack and Commands

Status: draft | Owner: [name]

## Release environment

Verified host: Windows, CPython 3.13.7/uv 0.13.10, Node 24.14.0/pnpm 11.25.0, PostgreSQL 18.7, and installed Chrome through Playwright. Python dependencies are resolved in `uv.lock`, web dependencies in `apps/web/pnpm-lock.yaml`; image tags and health checks are defined in Compose and the Dockerfiles. Commands and verification records live in the root README and `TASKS.md`. The production advisory artifact is `artifacts/mesh-model.json` v1.0.0; starting the release does not download or train on raw research data.

Prefer technologies the team knows and can deploy reliably. A hackathon deadline is not a reason to skip validation, but it is a reason to avoid unnecessary infrastructure.

## Stack decisions

| Layer | Choice | Exact version / lockfile | Why | Alternatives / tradeoffs |
| --- | --- | --- | --- | --- |
| Frontend | [choice or N/A] | [version] | [reason] | [tradeoff] |
| Backend | [choice or N/A] | [version] | [reason] | [tradeoff] |
| Runtime / language | [choice] | [version] | [reason] | [tradeoff] |
| Database | [choice or N/A] | [version] | [reason] | [tradeoff] |
| Authentication | [choice or N/A] | [version] | [reason] | [tradeoff] |
| AI / external APIs | [choice or N/A] | [model/API version] | [reason] | [tradeoff] |
| Test tools | [unit/integration/E2E] | [versions] | [reason] | [tradeoff] |
| Hosting / CI | [choice] | [configuration] | [reason] | [tradeoff] |

Do not use `latest` as a reproducibility plan. Commit the appropriate dependency lockfile.

## Verified command registry

Fill with real commands after choosing the stack. A placeholder is not an executable command.

| Operation | Command | Expected result | Verified on |
| --- | --- | --- | --- |
| Install from lockfile | [command] | [dependencies installed] | [date/environment] |
| Local development | [command] | [URL] | [date/environment] |
| Lint | [command] | [zero errors] | [date/environment] |
| Typecheck, if applicable | [command or N/A + reason] | [zero errors] | [date/environment] |
| Unit tests | [command] | [tests pass] | [date/environment] |
| Integration tests | [command] | [tests pass] | [date/environment] |
| End-to-end tests | [command] | [tests pass] | [date/environment] |
| Production build | [command] | [artifact] | [date/environment] |
| Migrate / seed | [commands or N/A] | [schema and test data] | [date/environment] |
| Start production | [command] | [URL / health check] | [date/environment] |
| Dependency / secret scan | [commands] | [triaged findings] | [date/environment] |

## Environment and dependencies

- Supported OS/runtime versions: [matrix].
- Local, test, staging, and production differences: [details].
- Environment variables: see `.env.example`; document which are mandatory and which may be public.
- External service setup, quotas, sandbox accounts, and cost limits: [details].
- License compatibility and third-party attribution: [review].
- Upgrade policy and known dependency risks: [details].

## Deployment

- Host, region, build/start configuration: [details].
- Secret injection and environment validation: [details].
- Database migration order and compatibility: [details].
- Health check, logs, alerts, and rollback mechanism: [details].
- Post-deploy verification: [commands, deployed URL, expected outcomes].
