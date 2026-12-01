import { isIP } from "node:net";
import type { NextRequest } from "next/server";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { database } from "./db";
import { boundary, HttpError, notFound, payload, requireOrigin, resourceId, respond, validated } from "./http";
import { can, roles } from "./permissions";
import { audit, hashPassword, loginSchema, recheckMutation, roleSchema, rotate, signIn, signOut, withAuth } from "./session";

const blank = z.strictObject({});
const pageSchema = z.strictObject({ limit: z.coerce.number().int().min(1).max(100).default(50), offset: z.coerce.number().int().min(0).max(10000).default(0) });
const userSchema = z.strictObject({ email: z.email().max(254).transform(email => email.toLowerCase()), password: z.string().min(14).max(128), role: z.enum(roles) });
const deviceSchema = z.strictObject({ name: z.string().trim().min(2).max(80), buildingId: resourceId,
  ipAddress: z.string().max(45).refine(ip => Boolean(isIP(ip))), macAddress: z.string().regex(/^([a-f0-9]{2}:){5}[a-f0-9]{2}$/i),
  firmwareVersion: z.string().trim().min(1).max(80) });
const publicDevice = { id: true, name: true, status: true, building: { select: { id: true, name: true } } } as const;
const fullDevice = { ...publicDevice, ipAddress: true, macAddress: true, firmwareVersion: true } as const;
const userDTO = { id: true, email: true, role: true, isActive: true, createdAt: true } as const;
const pagination = (req: NextRequest) => validated(pageSchema, Object.fromEntries(req.nextUrl.searchParams));
const conflict = (detail: string) => new HttpError(409, "CONFLICT", detail);
const id = (input: string) => validated(resourceId, input);

async function keepLastAdmin(tx: Prisma.TransactionClient, removingAdmin: boolean) {
  if (!removingAdmin) return;
  const count = await tx.user.count({ where: { role: "SUPER_ADMIN", isActive: true } });
  if (count <= 1) throw conflict("At least one active Super Admin must remain");
}

async function revokeUserSessions(tx: Prisma.TransactionClient, userId: string) {
  const revokedAt = new Date();
  await tx.session.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt } });
  await tx.refreshToken.updateMany({ where: { session: { userId }, revokedAt: null }, data: { revokedAt } });
}

export function dispatch(request: NextRequest, segments: string[]) {
  if (request.method === "GET" && segments.join("/") === "health") return respond({ status: "ok" });
  if (request.method === "OPTIONS" || request.method === "HEAD") return new Response(null, { status: 405, headers: { Allow: "GET, POST, PATCH, DELETE" } });
  const method = request.method;
  const path = segments.join("/");
  if (method === "POST" && ["auth/login", "auth/refresh", "auth/logout"].includes(path)) {
    return boundary(async () => {
      requireOrigin(request);
      if (path === "auth/login") return signIn(request, await payload(request, loginSchema));
      await payload(request, blank);
      return path === "auth/refresh" ? rotate(request) : signOut(request);
    });
  }
  if (method === "GET" && path === "auth/session") return withAuth(async (_req, actor) => respond({ email: actor.email, role: actor.role }), "session")(request);
  if (method === "GET" && path === "devices") return withAuth(async (req, actor) => {
    const { limit, offset } = pagination(req);
    const args = { where: { deletedAt: null }, take: limit, skip: offset, orderBy: { id: "asc" as const } };
    // Sensitive columns are not fetched in the masked path, not merely removed in the browser.
    if (can(actor.role, "devices:read_full")) return respond(await database().device.findMany({ ...args, select: fullDevice }));
    return respond(await database().device.findMany({ ...args, select: publicDevice }));
  }, ["devices:read_full", "devices:read_masked"])(request);
  if (method === "GET" && path === "buildings") return withAuth(async () =>
    respond(await database().building.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } })),
  ["devices:read_full", "devices:read_masked"])(request);
  if (method === "POST" && path === "devices") return withAuth(async (req, actor) => {
    const values = await payload(req, deviceSchema);
    const result = await database().$transaction(async tx => {
      const current = await recheckMutation(tx, actor, "devices:write");
      if (!await tx.building.findUnique({ where: { id: values.buildingId }, select: { id: true } })) throw notFound();
      if (await tx.device.findUnique({ where: { name: values.name }, select: { id: true } })) throw conflict("Device name already exists");
      const device = await tx.device.create({ data: { ...values, macAddress: values.macAddress.toLowerCase() }, select: fullDevice });
      await audit(tx, current, "device:create", device.id);
      return device;
    });
    return respond(result, 201);
  }, "devices:write")(request);
  if (segments[0] === "devices" && segments.length === 3 && segments[2] === "reboot" && method === "POST") {
    return withAuth(async (req, actor) => {
      await payload(req, blank);
      const deviceId = id(segments[1]);
      const result = await database().$transaction(async tx => {
        const current = await recheckMutation(tx, actor, "devices:reboot");
        const [exists] = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM security."Device"
          WHERE id=${deviceId}::uuid AND "deletedAt" IS NULL FOR UPDATE`;
        if (!exists) throw notFound();
        const recent = await tx.deviceCommand.findFirst({ where: { deviceId, kind: "SIMULATED_REBOOT", createdAt: { gt: new Date(Date.now() - 30_000) } } });
        if (recent) throw conflict("A simulated reboot was already requested for this device");
        const command = await tx.deviceCommand.create({ data: { deviceId, submittedBy: current.userId, kind: "SIMULATED_REBOOT" } });
        await audit(tx, current, "device:reboot", deviceId, { commandId: command.id, simulated: true });
        return { commandId: command.id, deviceId, state: "SIMULATED_QUEUED" };
      });
      return respond(result, 202);
    }, "devices:reboot")(request);
  }
  if (segments[0] === "devices" && segments.length === 2 && method === "DELETE") return withAuth(async (_req, actor) => {
    const deviceId = id(segments[1]);
    await database().$transaction(async tx => {
      const current = await recheckMutation(tx, actor, "devices:delete");
      const updated = await tx.device.updateMany({ where: { id: deviceId, deletedAt: null }, data: { deletedAt: new Date() } });
      if (!updated.count) throw notFound();
      await audit(tx, current, "device:delete", deviceId);
    });
    return new Response(null, { status: 204 });
  }, "devices:delete")(request);
  if (method === "GET" && path === "alerts") return withAuth(async req => {
    const { limit, offset } = pagination(req);
    return respond(await database().alert.findMany({ take: limit, skip: offset, orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      select: { id: true, title: true, createdAt: true, resolvedAt: true, device: { select: publicDevice } } }));
  }, "alerts:read")(request);
  if (segments[0] === "alerts" && segments.length === 3 && segments[2] === "resolve" && method === "POST") {
    return withAuth(async (req, actor) => {
      await payload(req, blank);
      const alertId = id(segments[1]);
      const resolvedAt = new Date();
      await database().$transaction(async tx => {
        const current = await recheckMutation(tx, actor, "alerts:resolve");
        const update = await tx.alert.updateMany({ where: { id: alertId, resolvedAt: null }, data: { resolvedAt } });
        if (!update.count) {
          if (!await tx.alert.findUnique({ where: { id: alertId }, select: { id: true } })) throw notFound();
          throw conflict("Alert is already resolved");
        }
        await audit(tx, current, "alert:resolve", alertId);
      });
      return respond({ id: alertId, resolvedAt });
    }, "alerts:resolve")(request);
  }
  if (method === "GET" && path === "admin/users") return withAuth(async req => {
    const { limit, offset } = pagination(req);
    return respond(await database().user.findMany({ select: userDTO, take: limit, skip: offset, orderBy: { id: "asc" } }));
  }, "users:manage")(request);
  if (method === "POST" && path === "admin/users") return withAuth(async (req, actor) => {
    const values = await payload(req, userSchema);
    const passwordHash = await hashPassword(values.password);
    const user = await database().$transaction(async tx => {
      await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(80291142)`;
      const current = await recheckMutation(tx, actor, "users:manage");
      if (await tx.user.findUnique({ where: { email: values.email }, select: { id: true } })) throw conflict("Account already exists");
      const created = await tx.user.create({ data: { email: values.email, role: values.role, passwordHash }, select: userDTO });
      await audit(tx, current, "user:create", created.id, { role: created.role });
      return created;
    });
    return respond(user, 201);
  }, "users:manage")(request);
  if (segments[0] === "admin" && segments[1] === "users" && segments.length === 4 && method === "PATCH"
      && ["role", "active"].includes(segments[3])) return withAuth(async (req, actor) => {
    const targetId = id(segments[2]);
    const change = segments[3] === "role" ? await payload(req, roleSchema) : await payload(req, z.strictObject({ isActive: z.boolean() }));
    const user = await database().$transaction(async tx => {
      await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(80291142)`;
      const current = await recheckMutation(tx, actor, "users:manage");
      const target = await tx.user.findUnique({ where: { id: targetId }, select: userDTO });
      if (!target) throw notFound();
      const deletingAdmin = "role" in change ? change.role !== "SUPER_ADMIN" : !change.isActive;
      await keepLastAdmin(tx, target.role === "SUPER_ADMIN" && target.isActive && deletingAdmin);
      if ("role" in change ? change.role === target.role : change.isActive === target.isActive) return target;
      const updated = await tx.user.update({ where: { id: targetId }, data: change, select: userDTO });
      await revokeUserSessions(tx, targetId);
      const details = "role" in change ? { before: target.role, after: updated.role } : { before: target.isActive, after: updated.isActive };
      await audit(tx, current, "role" in change ? "user:role_change" : "user:active_change", targetId, details);
      return updated;
    });
    return respond(user);
  }, "users:manage")(request);
  if (method === "GET" && path === "admin/audit") return withAuth(async req => {
    const { limit, offset } = pagination(req);
    return respond(await database().auditLog.findMany({ take: limit, skip: offset, orderBy: [{ timestamp: "desc" }, { id: "desc" }] }));
  }, "audit:read")(request);
  return boundary(async () => { throw notFound(); });
}
