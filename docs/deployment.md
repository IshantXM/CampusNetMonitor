# Deployment and rollback

## Local PostgreSQL on Windows or Linux

The host launcher connects to your existing database (for example `CampusNetMonitor`). It does not create or remove the database. Create a login role named `campusnet_runtime` with a generated password. Do not grant it ownership, DDL privileges, `CREATEROLE`, or database superuser. Keep migration-owner URLs separate. Both service runtime URLs must target the **same** database because the FastAPI mutations append audit events in the same transaction.

1. Copy `.env.example` to ignored `.env` and configure the database URLs, two distinct random keys and bootstrap admin. For Windows PostgreSQL on the host use `127.0.0.1`; the host launcher also rewrites `host.docker.internal` to loopback.
2. Install Node 24 with Corepack, Python 3.13 and `python -m pip install uv==0.13.10`.
3. `node scripts/local.mjs setup` installs locked packages, generates the Prisma client, applies both migrations, grants the runtime role, seeds the initial account if credentials are provided and builds Next.js. Re-running seed does not reset an existing account password.
4. `node scripts/local.mjs start` starts both services on loopback. Set `LOCAL_WEB_PORT` and `LOCAL_API_PORT` in the shell if the defaults are occupied. Visit the printed **localhost** URL so the origin matches and Chromium accepts the Secure cookies on loopback. Remote deployment requires HTTPS.
5. Sign in at `/login`. Only authorized staff may view `/dashboard`. Bootstrap credentials are held in `.env`; remove the bootstrap password after first use and keep it in your password manager. Rotate any database password previously shared.

Run `node scripts/local.mjs smoke` against an isolated test instance. Set `SMOKE_EMAIL` and `SMOKE_PASSWORD` when not using the bootstrap administrator, and use matching `LOCAL_WEB_PORT`/`LOCAL_API_PORT` overrides for both commands. The suite creates and retires synthetic test records; do not point it at a live operational database.

## Docker Compose and hosting

Point both sets of URLs at an existing PostgreSQL server reachable by the containers. On Docker Desktop, `host.docker.internal` only works when PostgreSQL/host routing permits it; don't expose the database publicly to make it work. Use the host launcher when PostgreSQL only listens on the host loopback interface. For managed PostgreSQL configure TLS (`sslmode=require`, or verified TLS as supported by the provider). Inject secrets, including migration URLs, only into their designated jobs.

```sh
docker compose config --quiet
docker compose up --build --wait --wait-timeout 120
docker compose run --rm auth-seed
```

Compose jobs run Prisma and Alembic before the services, and runtime containers don't receive the migration-owner credentials. Public hosting requires a TLS edge with HSTS, stringent time/body/rate limits, appropriate PostgreSQL access and backups, and a trusted IP header policy. Bind FastAPI privately. The packaged model and matching evaluation summary are required at startup. No production hardware integration is configured.

## Recovery

Export a database backup before upgrades, test restore to a separate database, and retain the compatible prior image. Request IDs and `docker compose logs --tail 80 api web` can help diagnose failures without leaking credentials. User and session revocation is effective on the next request; revoke active sessions and rotate signing keys immediately if compromised. Do not remove a database or relax audit triggers to recover an upgrade. Institute retention for expired token-family tombstones, login buckets, and separately backed-up audit logs before public rollout.
