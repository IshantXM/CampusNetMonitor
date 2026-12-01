import { randomBytes } from "node:crypto";
import { expect, request, test, type APIRequestContext, type APIResponse } from "@playwright/test";

type Session = { access: string; refresh: string };

function collectCookies(response: APIResponse): Session {
  const cookies = response.headersArray().filter(v => v.name.toLowerCase() === "set-cookie").map(v => v.value);
  expect(cookies.length).toBe(2);
  expect(cookies.every(cookie => /;\s*Secure/i.test(cookie) && /;\s*HttpOnly/i.test(cookie) && /;\s*SameSite=Strict/i.test(cookie))).toBe(true);
  const access = cookies.find(value => value.startsWith("__Host-campusnet-access="));
  const refresh = cookies.find(value => value.startsWith("__Secure-campusnet-refresh="));
  if (!access || !refresh) throw new Error("Expected access and refresh cookies");
  return { access: access.split(";", 1)[0], refresh: refresh.split(";", 1)[0] };
}

async function login(context: APIRequestContext, origin: string, email: string, password: string) {
  const response = await context.post("/api/auth/login", { data: { email, password }, headers: { origin } });
  expect(response.status()).toBe(200);
  return collectCookies(response);
}

test("RBAC, refresh replay, instant revocation, last-admin guard and audited mutations", async ({ baseURL }) => {
  test.setTimeout(45_000);
  const email = process.env.SMOKE_EMAIL, password = process.env.SMOKE_PASSWORD;
  if (!baseURL || !email || !password) throw new Error("Provision and set smoke administrator credentials");
  const origin = new URL(baseURL).origin;
  const anonymous = await request.newContext({ baseURL });
  const admin = await request.newContext({ baseURL });
  const viewer = await request.newContext({ baseURL });
  const viewerEmail = `viewer-${randomBytes(5).toString("hex")}@test.invalid`;
  const viewerPassword = randomBytes(24).toString("base64url");
  let viewerId: string | undefined;
  let fixture: string | undefined;
  let adminSession: Session | undefined;
  try {
    expect((await anonymous.get("/api/devices")).status()).toBe(401);
    expect((await anonymous.get("/api/v1/models/active")).status()).toBe(401);
    expect((await anonymous.post("/api/auth/login", { headers: { origin: "https://other.invalid" }, data: { email, password } })).status()).toBe(403);
    adminSession = await login(admin, origin, email, password);
    const settings = { origin, cookie: adminSession.access };
    const buildings = await (await admin.get("/api/buildings", { headers: settings })).json() as { id: string }[];
    const created = await admin.post("/api/devices", { headers: settings, data: { name: `SMOKE-${randomBytes(5).toString("hex")}`,
      buildingId: buildings[0].id, ipAddress: "192.0.2.200", macAddress: "02:00:5e:00:01:01", firmwareVersion: "smoke-1" } });
    expect(created.status()).toBe(201);
    const deviceId: string = (await created.json()).id;
    fixture = deviceId;
    const user = await admin.post("/api/admin/users", { headers: settings, data: { email: viewerEmail, password: viewerPassword, role: "VIEWER" } });
    expect(user.status()).toBe(201);
    const id: string = (await user.json()).id;
    viewerId = id;
    const userSession = await login(viewer, origin, viewerEmail, viewerPassword);
    const viewSettings = { origin, cookie: userSession.access };
    const visible = await viewer.get("/api/devices", { headers: viewSettings });
    expect(visible.status()).toBe(200);
    expect((await visible.json()).every((item: object) => !["ipAddress", "macAddress", "firmwareVersion"].some(k => k in item))).toBe(true);
    const unmasked = await admin.get("/api/devices", { headers: settings });
    expect((await unmasked.json()).some((item: { id: string; ipAddress?: string }) => item.id === deviceId && item.ipAddress === "192.0.2.200")).toBe(true);
    expect((await viewer.post(`/api/devices/${deviceId}/reboot`, { headers: viewSettings, data: {} })).status()).toBe(403);
    expect((await viewer.get("/api/admin/audit", { headers: viewSettings })).status()).toBe(403);
    const reboot = await admin.post(`/api/devices/${deviceId}/reboot`, { headers: settings, data: {} });
    expect(reboot.status()).toBe(202);
    const audit = await admin.get("/api/admin/audit", { headers: settings });
    expect((await audit.json()).some((event: { action: string; targetResourceId: string }) => event.action === "device:reboot" && event.targetResourceId === deviceId)).toBe(true);

    const first = await anonymous.post("/api/auth/refresh", { headers: { origin, cookie: userSession.refresh }, data: {} });
    expect(first.status()).toBe(200);
    const rotated = collectCookies(first);
    const replay = await anonymous.post("/api/auth/refresh", { headers: { origin, cookie: userSession.refresh }, data: {} });
    expect(replay.status()).toBe(401);
    const revoked = await anonymous.get("/api/auth/session", { headers: { cookie: rotated.access } });
    expect(revoked.status()).toBe(401);
    const userAgain = await login(viewer, origin, viewerEmail, viewerPassword);
    expect((await admin.patch(`/api/admin/users/${id}/role`, { headers: settings, data: { role: "NETWORK_ENGINEER" } })).status()).toBe(200);
    expect((await anonymous.get("/api/auth/session", { headers: { cookie: userAgain.access } })).status()).toBe(401);
    const engineer = await login(viewer, origin, viewerEmail, viewerPassword);
    const engineerSettings = { origin, cookie: engineer.access };
    expect((await viewer.get("/api/devices", { headers: engineerSettings })).status()).toBe(200);
    expect((await viewer.delete(`/api/devices/${deviceId}`, { headers: engineerSettings })).status()).toBe(403);
    const members = await (await admin.get("/api/admin/users", { headers: settings })).json() as { id: string; email: string; role: string; isActive: boolean }[];
    const admins = members.filter(u => u.role === "SUPER_ADMIN" && u.isActive);
    if (admins.length === 1 && admins[0].email === email) {
      expect((await admin.patch(`/api/admin/users/${admins[0].id}/role`, { headers: settings, data: { role: "VIEWER" } })).status()).toBe(409);
    }
    expect((await admin.delete(`/api/devices/${deviceId}`, { headers: settings })).status()).toBe(204);
    fixture = undefined;
    expect((await viewer.post("/api/auth/logout", { headers: { origin, cookie: engineer.refresh }, data: {} })).status()).toBe(204);
    expect((await anonymous.get("/api/auth/session", { headers: { cookie: engineer.access } })).status()).toBe(401);
    for (let attempt = 0; attempt < 5; attempt++) {
      expect((await anonymous.post("/api/auth/login", { headers: { origin }, data: { email: viewerEmail, password: "incorrect-password" } })).status()).toBe(401);
    }
    expect((await anonymous.post("/api/auth/login", { headers: { origin }, data: { email: viewerEmail, password: viewerPassword } })).status()).toBe(401);
  } finally {
    if (adminSession) {
      const headers = { origin, cookie: adminSession.access };
      if (fixture) await admin.delete(`/api/devices/${fixture}`, { headers });
      if (viewerId) await admin.patch(`/api/admin/users/${viewerId}/active`, { headers, data: { isActive: false } });
    }
    await Promise.all([anonymous.dispose(), admin.dispose(), viewer.dispose()]);
  }
});
