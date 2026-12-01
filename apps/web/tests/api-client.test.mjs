import assert from "node:assert/strict";
import { test } from "node:test";
import { api } from "../src/lib/api-client.ts";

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

test("presents the server error with a request reference", async (t) => {
  t.mock.method(globalThis, "fetch", async () => Response.json({ detail: "Select a location" },
    { status: 422, headers: { "x-request-id": "ticket" } }));
  await assert.rejects(api("reports", {}), /Select a location \(request ticket\)/);
});
