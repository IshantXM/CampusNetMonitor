import { spawn } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseEnv } from "node:util";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const web = resolve(root, "apps/web");
const file = resolve(root, ".env");
if (!existsSync(file)) throw new Error("Create the ignored .env from .env.example before starting");
const env = { ...process.env, ...parseEnv(readFileSync(file, "utf8")) };
for (const key of ["AUTH_DATABASE_URL", "AUTH_MIGRATION_URL", "DATABASE_URL", "DATABASE_MIGRATION_URL"]) {
  if (!env[key]) throw new Error(`Missing ${key} in .env`);
  const url = new URL(env[key]);
  if (url.hostname === "host.docker.internal") url.hostname = "127.0.0.1";
  env[key] = url.toString();
}
const webPort = Number(process.env.LOCAL_WEB_PORT ?? env.WEB_PORT ?? 3000);
const apiPort = Number(process.env.LOCAL_API_PORT ?? env.API_PORT ?? 8000);
if (![webPort, apiPort].every(port => Number.isInteger(port) && port >= 1024 && port <= 65535) || webPort === apiPort) {
  throw new Error("Choose distinct valid local ports greater than 1023");
}
env.WEB_PUBLIC_ORIGIN = `http://localhost:${webPort}`;
env.CORS_ORIGINS = env.WEB_PUBLIC_ORIGIN;
env.API_INTERNAL_URL = `http://127.0.0.1:${apiPort}`;
env.APP_ENV = "production";

const liveEnv = { ...env };
for (const key of ["AUTH_MIGRATION_URL", "DATABASE_MIGRATION_URL", "INITIAL_ADMIN_PASSWORD"]) delete liveEnv[key];
const python = process.platform === "win32" ? "python" : "python3";
const run = (command, args, cwd, settings = env) => spawn(command, args, { cwd, env: settings, stdio: "inherit", shell: process.platform === "win32" && command === "corepack" });
async function wait(child) {
  await new Promise((done, fail) => {
    child.once("error", fail);
    child.once("exit", code => code === 0 ? done() : fail(new Error(`Setup step exited with status ${code}`)));
  });
}
const pnpm = (...args) => run("corepack", ["pnpm", ...args], web);

if (process.argv[2] === "setup") {
  await wait(pnpm("install", "--frozen-lockfile"));
  await wait(pnpm("exec", "prisma", "generate"));
  await wait(pnpm("db:migrate"));
  await wait(pnpm("db:grant-runtime"));
  await wait(run(python, ["-m", "uv", "sync", "--locked"], root));
  await wait(run(python, ["-m", "uv", "run", "--locked", "alembic", "-c", "services/api/alembic.ini", "upgrade", "head"], root));
  if (env.INITIAL_ADMIN_PASSWORD) await wait(pnpm("db:seed"));
  await wait(pnpm("build"));
} else if (process.argv[2] === "start") {
  const server = resolve(web, ".next/standalone/server.js");
  if (!existsSync(server)) throw new Error("Run node scripts/local.mjs setup first");
  mkdirSync(resolve(web, ".next/standalone/.next/static"), { recursive: true });
  cpSync(resolve(web, ".next/static"), resolve(web, ".next/standalone/.next/static"), { recursive: true });
  cpSync(resolve(web, "public"), resolve(web, ".next/standalone/public"), { recursive: true });
  const api = run(python, ["-m", "uv", "run", "--locked", "uvicorn", "app.main:app", "--app-dir", "services/api",
    "--host", "127.0.0.1", "--port", String(apiPort), "--no-access-log"], root, liveEnv);
  const site = run(process.execPath, [server], web, { ...liveEnv, HOSTNAME: "127.0.0.1", PORT: String(webPort), NODE_ENV: "production" });
  const close = () => { if (!api.killed) api.kill(); if (!site.killed) site.kill(); };
  for (const child of [api, site]) child.once("exit", code => { process.exitCode = code ?? 1; close(); });
  process.once("SIGINT", close); process.once("SIGTERM", close);
  console.log(`Landing ${env.WEB_PUBLIC_ORIGIN} · staff workspace ${env.WEB_PUBLIC_ORIGIN}/dashboard`);
} else if (process.argv[2] === "smoke") {
  const login = process.env.SMOKE_EMAIL ?? env.INITIAL_ADMIN_EMAIL;
  const password = process.env.SMOKE_PASSWORD ?? env.INITIAL_ADMIN_PASSWORD;
  if (!login || !password) throw new Error("Provide smoke administrator credentials through the environment");
  const smoke = { ...process.env, SMOKE_URL: env.WEB_PUBLIC_ORIGIN, SMOKE_EMAIL: login, SMOKE_PASSWORD: password };
  await wait(run("corepack", ["pnpm", "smoke"], web, smoke));
} else {
  throw new Error("Usage: node scripts/local.mjs setup|start|smoke");
}
