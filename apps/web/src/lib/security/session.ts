import { createHash, createHmac, randomBytes, randomUUID } from "node:crypto";
import { hash, verify } from "@node-rs/argon2";
import { SignJWT, jwtVerify, errors } from "jose";
import { NextResponse, type NextRequest } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { database } from "./db";
import { securityEnv } from "./env";
import { boundary, clientIp, forbidden, HttpError, requireOrigin, respond, unauthorized } from "./http";
import { can, roles, type Permission, type Role } from "./permissions";

const ACCESS_SECONDS = 300;
const SESSION_MS = 8 * 3600_000;
const REFRESH_MS = 2 * 3600_000;
const LOCK_MS = 15 * 60_000;
const ACCESS_COOKIE = "__Host-campusnet-access";
const REFRESH_COOKIE = "__Secure-campusnet-refresh";
const DUMMY = "$argon2id$v=19$m=65536,t=3,p=1$8W1vULkJmFi5kJ34a219hA$C5rQ4I5lYfCshALKVOH3hty4nfaGN2OP/HQbWPzNIFI";
const claims = z.object({ sub: z.uuid(), sid: z.uuid() });
const tokenShape = /^[A-Za-z0-9_-]{64}$/;
const cookieFlags = { httpOnly: true, secure: true, sameSite: "strict" as const };

export type Actor = { userId: string; sessionId: string; role: Role; email: string; ip: string | null };
type Tx = Prisma.TransactionClient;
type SessionResult = { sessionId: string; userId: string; token: string; expiresAt: Date };

export function hashPassword(password: string) {
  return hash(password, { algorithm: 2, memoryCost: 65536, timeCost: 3, parallelism: 1, outputLen: 32 }); // Argon2id
}

const tokenHash = (token: string) => createHash("sha256").update(token).digest("hex");
const tokenBytes = () => randomBytes(48).toString("base64url");
const key = () => Buffer.from(securityEnv().AUTH_SIGNING_SECRET, "hex");

export async function audit(tx: Tx, actor: Pick<Actor, "userId" | "role" | "ip">, action: string, targetResourceId: string,
  details?: Prisma.InputJsonValue) {
  await tx.auditLog.create({ data: { userId: actor.userId, role: actor.role, ipAddress: actor.ip, action, targetResourceId, details } });
}

export async function readActor(request: NextRequest): Promise<Actor> {
  const raw = request.cookies.get(ACCESS_COOKIE)?.value;
  if (!raw || raw.length > 1800) throw unauthorized();
  let decoded: z.infer<typeof claims>;
  try {
    const { payload } = await jwtVerify(raw, key(), { algorithms: ["HS256"], issuer: "campusnet-auth", audience: "campusnet-api", maxTokenAge: "5m", requiredClaims: ["exp", "sub", "sid"] });
    decoded = claims.parse(payload);
  } catch (error) {
    if (error instanceof errors.JOSEError || error instanceof z.ZodError) throw unauthorized();
    throw error;
  }
  const session = await database().session.findFirst({
    where: { id: decoded.sid, userId: decoded.sub, revokedAt: null, expiresAt: { gt: new Date() }, user: { isActive: true } },
    select: { user: { select: { role: true, email: true } } },
  });
  if (!session) throw unauthorized();
  return { userId: decoded.sub, sessionId: decoded.sid, role: session.user.role, email: session.user.email, ip: clientIp(request) };
}

export function withAuth(handler: (request: NextRequest, actor: Actor) => Promise<Response>,
  required: Permission | readonly Permission[] | "session") {
  return (request: NextRequest) => boundary(async () => {
    if (!['GET', 'HEAD'].includes(request.method)) requireOrigin(request);
    const actor = await readActor(request);
    if (required !== "session" && !(typeof required === "string" ? can(actor.role, required) : required.some(p => can(actor.role, p)))) {
      throw forbidden();
    }
    return handler(request, actor);
  });
}

export async function recheckMutation(tx: Tx, actor: Actor, required: Permission) {
  const [current] = await tx.$queryRaw<{ role: Role }[]>`SELECT u.role FROM security."User" u
    JOIN security."Session" s ON s."userId"=u.id WHERE u.id=${actor.userId}::uuid AND s.id=${actor.sessionId}::uuid
    AND u."isActive" AND s."revokedAt" IS NULL AND s."expiresAt" > now() FOR SHARE OF u, s`;
  if (!current) throw unauthorized();
  if (!can(current.role, required)) throw forbidden();
  return { ...actor, role: current.role };
}

async function setSessionCookies(result: SessionResult) {
  const access = await new SignJWT({ sid: result.sessionId }).setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setSubject(result.userId).setIssuer("campusnet-auth").setAudience("campusnet-api").setIssuedAt().setExpirationTime("5m").sign(key());
  const response = respond({ ok: true });
  response.cookies.set(ACCESS_COOKIE, access, { ...cookieFlags, path: "/", maxAge: ACCESS_SECONDS });
  response.cookies.set(REFRESH_COOKIE, result.token, { ...cookieFlags, path: "/api/auth", expires: result.expiresAt });
  return response;
}

const clearCookies = () => {
  const response = new NextResponse(null, { status: 204 });
  response.cookies.set(ACCESS_COOKIE, "", { ...cookieFlags, path: "/", maxAge: 0 });
  response.cookies.set(REFRESH_COOKIE, "", { ...cookieFlags, path: "/api/auth", maxAge: 0 });
  return response;
};

const agent = (request: NextRequest) => Array.from(request.headers.get("user-agent") ?? "")
  .filter(character => character.charCodeAt(0) >= 32 && character.charCodeAt(0) !== 127).join("").slice(0, 255);

async function throttle(request: NextRequest) {
  const ip = clientIp(request) ?? "unattributed";
  const bucketKey = createHmac("sha256", key()).update("login:" + ip).digest("hex");
  const window = new Date(Math.floor(Date.now() / LOCK_MS) * LOCK_MS);
  const [row] = await database().$queryRaw<{ attempts: number }[]>`INSERT INTO security."LoginBucket" (key, "window", attempts)
    VALUES (${bucketKey}, ${window}, 1) ON CONFLICT (key,"window") DO UPDATE SET attempts=LEAST(security."LoginBucket".attempts + 1, 1000) RETURNING attempts`;
  if (row.attempts > 24) throw new HttpError(429, "RATE_LIMITED", "Too many attempts. Try again later");
}

export async function signIn(request: NextRequest, login: { email: string; password: string }) {
  await throttle(request);
  const known = await database().user.findUnique({ where: { email: login.email }, select: { id: true, passwordHash: true } });
  const correct = await verify(known?.passwordHash ?? DUMMY, login.password);
  if (!known) throw unauthorized();
  const db = database();
  const started = await db.$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM security."User" WHERE id=${known.id}::uuid FOR UPDATE`;
    const user = await tx.user.findUnique({ where: { id: known.id } });
    const now = new Date();
    if (!user?.isActive || (user.lockedUntil && user.lockedUntil > now) || user.passwordHash !== known.passwordHash) return null;
    if (!correct) {
      const count = (user.lockedUntil ? 0 : user.failedLoginAttempts) + 1;
      await tx.user.update({ where: { id: user.id }, data: { failedLoginAttempts: count, lockedUntil: count >= 5 ? new Date(+now + LOCK_MS) : null } });
      if (count >= 5) await audit(tx, { userId: user.id, role: user.role, ip: clientIp(request) }, "auth:locked", user.id);
      return null;
    }
    await tx.user.update({ where: { id: user.id }, data: { failedLoginAttempts: 0, lockedUntil: null } });
    const session = await tx.session.create({ data: { userId: user.id, expiresAt: new Date(+now + SESSION_MS) } });
    const token = tokenBytes(), expiresAt = new Date(+now + REFRESH_MS);
    await tx.refreshToken.create({ data: { tokenHash: tokenHash(token), sessionId: session.id, expiresAt, userAgent: agent(request) } });
    await audit(tx, { userId: user.id, role: user.role, ip: clientIp(request) }, "auth:login", session.id);
    return { sessionId: session.id, userId: user.id, token, expiresAt };
  });
  if (!started) throw unauthorized();
  return setSessionCookies(started);
}

async function holdSession(tx: Tx, sessionId: string) {
  await tx.$queryRaw`SELECT u.id FROM security."User" u JOIN security."Session" s ON s."userId"=u.id
    WHERE s.id=${sessionId}::uuid FOR SHARE OF u`;
  await tx.$queryRaw`SELECT id FROM security."Session" WHERE id=${sessionId}::uuid FOR UPDATE`;
}

export async function rotate(request: NextRequest) {
  const token = request.cookies.get(REFRESH_COOKIE)?.value;
  if (!token || !tokenShape.test(token)) throw unauthorized();
  const digest = tokenHash(token);
  const result = await database().$transaction(async tx => {
    const lookup = await tx.refreshToken.findUnique({ where: { tokenHash: digest }, select: { sessionId: true } });
    if (!lookup) return null;
    await holdSession(tx, lookup.sessionId);
    const entry = await tx.refreshToken.findUnique({ where: { tokenHash: digest }, include: { session: { include: { user: true } } } });
    if (!entry) return null;
    const session = entry.session, now = new Date();
    if (session.revokedAt || session.expiresAt <= now || !session.user.isActive) return null;
    const actor = { userId: session.userId, role: session.user.role, ip: clientIp(request) };
    if (entry.revokedAt) {
      await tx.session.update({ where: { id: session.id }, data: { revokedAt: now } });
      await tx.refreshToken.updateMany({ where: { sessionId: session.id, revokedAt: null }, data: { revokedAt: now } });
      await audit(tx, actor, "auth:refresh_replay", session.id);
      return null;
    }
    if (entry.expiresAt <= now) return null;
    await tx.refreshToken.update({ where: { tokenHash: digest }, data: { revokedAt: now } });
    const fresh = tokenBytes(), expiresAt = new Date(Math.min(+session.expiresAt, +now + REFRESH_MS));
    await tx.refreshToken.create({ data: { tokenHash: tokenHash(fresh), sessionId: session.id, expiresAt, userAgent: agent(request) } });
    await audit(tx, actor, "auth:refresh", session.id);
    return { sessionId: session.id, userId: session.userId, token: fresh, expiresAt };
  });
  if (!result) throw unauthorized();
  return setSessionCookies(result);
}

export async function signOut(request: NextRequest) {
  const token = request.cookies.get(REFRESH_COOKIE)?.value;
  let sessionId = token && tokenShape.test(token) ? (await database().refreshToken.findUnique({
    where: { tokenHash: tokenHash(token) }, select: { sessionId: true },
  }))?.sessionId : undefined;
  if (!sessionId) {
    try { sessionId = (await readActor(request)).sessionId; }
    catch (error) { if (!(error instanceof HttpError && error.status === 401)) throw error; }
  }
  if (sessionId) await database().$transaction(async tx => {
    await holdSession(tx, sessionId);
    const session = await tx.session.findUnique({ where: { id: sessionId }, include: { user: true } });
    if (!session || session.revokedAt) return;
    const revokedAt = new Date();
    await tx.session.update({ where: { id: session.id }, data: { revokedAt } });
    await tx.refreshToken.updateMany({ where: { sessionId: session.id, revokedAt: null }, data: { revokedAt } });
    await audit(tx, { userId: session.userId, role: session.user.role, ip: clientIp(request) }, "auth:logout", session.id);
  });
  return clearCookies();
}

export const loginSchema = z.strictObject({ email: z.email().max(254).transform(value => value.toLowerCase()), password: z.string().min(1).max(128) });
export const roleSchema = z.strictObject({ role: z.enum(roles) });

export function forwardAssertion(actor: Actor, method: string, url: URL, body?: Uint8Array) {
  return new SignJWT({ sid: actor.sessionId, method, pathname: url.pathname, query: url.search.slice(1),
    body: createHash("sha256").update(body ?? "").digest("hex"), ip: actor.ip }).setJti(randomUUID()).setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setSubject(actor.userId).setIssuedAt().setExpirationTime("15s").setIssuer("campusnet-gateway").setAudience("campusnet-python")
    .sign(Buffer.from(securityEnv().GATEWAY_SECRET, "hex"));
}
