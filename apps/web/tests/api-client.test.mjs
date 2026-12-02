import assert from "node:assert/strict";
import { test } from "node:test";
import { api, securityApi } from "../src/lib/api-client.ts";

test("uses same-origin paths and forwards typed JSON", async (t) => {
  t.mock.method(globalThis, "fetch", async (path, options) => {
    assert.equal(path, "/api/v1/reports");
    assert.equal(options.method, "POST");
    assert.equal(options.headers["Content-Type"], "application/json");
    assert.equal(JSON.parse(options.body).location_id, "library-1");
    return Response.json({ id: "report-1" }, { status: 201 });
  });
  assert.deepEqual(await api("reports", { location_id: "library-1" }), { id: "report-1" });
});

test("issues GET requests without a body when payload is omitted", async (t) => {
  t.mock.method(globalThis, "fetch", async (path, options) => {
    assert.equal(path, "/api/v1/models/active");
    assert.equal(options.method, undefined);
    assert.equal(options.body, undefined);
    return Response.json({ name: "mesh-ae", version: "1.0.0" }, { status: 200 });
  });
  assert.deepEqual(await api("models/active"), { name: "mesh-ae", version: "1.0.0" });
});

test("refreshes the session once on 401 and retries the original request", async (t) => {
  const calls = [];
  t.mock.method(globalThis, "fetch", async (path) => {
    calls.push(path);
    if (calls.length === 1) return Response.json({ detail: "Expired" }, { status: 401 });
    if (calls.length === 2) return Response.json({ ok: true }, { status: 200 });
    return Response.json({ active_incidents: 4 }, { status: 200 });
  });
  assert.deepEqual(await api("dashboard/summary"), { active_incidents: 4 });
  assert.deepEqual(calls, ["/api/v1/dashboard/summary", "/api/auth/refresh", "/api/v1/dashboard/summary"]);
});

test("does not attempt session refresh on auth/login 401", async (t) => {
  const calls = [];
  t.mock.method(globalThis, "fetch", async (path) => {
    calls.push(path);
    return Response.json({ detail: "Invalid credentials" }, { status: 401, headers: { "x-request-id": "req-1" } });
  });
  await assert.rejects(securityApi("auth/login", { email: "a@b.c", password: "wrong" }), /Invalid credentials \(request req-1\)/);
  assert.deepEqual(calls, ["/api/auth/login"]);
});

test("presents the server error with a request reference", async (t) => {
  t.mock.method(globalThis, "fetch", async () => Response.json({ detail: "Select a location" },
    { status: 422, headers: { "x-request-id": "ticket" } }));
  await assert.rejects(api("reports", {}), /Select a location \(request ticket\)/);
});
