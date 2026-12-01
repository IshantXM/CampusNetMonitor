# CampusNetMirror web app

Use Node 24 and Corepack. `corepack pnpm install --frozen-lockfile`, then `corepack pnpm dev`. The App Router proxies allowlisted API routes using the runtime `API_INTERNAL_URL` (default `http://127.0.0.1:8000`). Set `WEB_PUBLIC_ORIGIN` to the external browser origin when running behind a proxy or on a nondefault port.

Run `corepack pnpm lint`, `corepack pnpm typecheck`, `corepack pnpm test`, and `corepack pnpm build`. For the browser workflow, install the Playwright Chromium browser and run `corepack pnpm smoke` against a running stack. Use `SMOKE_URL` for alternate ports and `RECORD_DEMO=1` to retain a short video. See the [root README](../../README.md) for deployment and study reproduction.
