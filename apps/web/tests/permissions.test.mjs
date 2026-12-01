import assert from "node:assert/strict";
import { test } from "node:test";
import { can, permissions } from "../src/lib/security/permissions.ts";

test("security matrix grants only the documented permissions", () => {
  const actual = (role) => permissions.filter(permission => can(role, permission));
  assert.deepEqual(actual("VIEWER"), ["analytics:read", "alerts:read", "devices:read_masked"]);
  assert.deepEqual(actual("NETWORK_ENGINEER"), ["analytics:read", "alerts:read", "alerts:resolve", "devices:read_full", "devices:reboot"]);
  assert.deepEqual(actual("SUPER_ADMIN"), permissions.filter(permission => permission !== "devices:read_masked"));
  assert.deepEqual(actual("UNKNOWN_ROLE"), []);
});
