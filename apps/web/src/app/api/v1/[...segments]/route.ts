import type { NextRequest } from "next/server";
import { withAuth, forwardAssertion } from "@/lib/security/session";
import { HttpError, payloadBytes } from "@/lib/security/http";

const getRoutes = /^(dashboard\/summary|incidents(?:\/[\w-]+)?|models\/active(?:\/evaluation)?|reports\/[\w-]+)$/;
const postRoutes = /^(reports|diagnoses|incidents\/[\w-]+\/(status|notes))$/;
const patchRoutes = /^incidents\/[\w-]+\/status$/;

function requiredPermission(method: string, path: string) {
  if (method === "GET" && /^(dashboard\/summary|models\/active(?:\/evaluation)?)$/.test(path)) return "analytics:read" as const;
  if (method === "GET" && /^(incidents(?:\/[\w-]+)?|reports\/[\w-]+)$/.test(path)) return "alerts:read" as const;
  if (method === "GET") throw new HttpError(404, "NOT_FOUND", "Route not found");
  if (method === "POST" && path === "diagnoses") return "alerts:resolve" as const;
  if (method === "POST" && /^(reports|incidents\/[\w-]+\/(status|notes))$/.test(path)) return "alerts:resolve" as const;
  if (method === "PATCH" && patchRoutes.test(path)) return "alerts:resolve" as const;
  throw new HttpError(404, "NOT_FOUND", "Route not found");
}

async function proxy(request: NextRequest, context: { params: Promise<{ segments: string[] }> }) {
  const path = (await context.params).segments.join("/");
  const writing = request.method === "POST" || request.method === "PATCH";
  const known = request.method === "PATCH" ? patchRoutes : writing ? postRoutes : getRoutes;
  if (!known.test(path)) return Response.json({ error: "NOT_FOUND", detail: "Not found" }, { status: 404 });
  return withAuth(async (authorizedRequest, actor) => {
    const body = writing ? await payloadBytes(authorizedRequest) : undefined;
    const url = new URL(`/api/v1/${path}`, process.env.API_INTERNAL_URL ?? "http://127.0.0.1:8000");
    url.search = new URL(authorizedRequest.url).search;
    const assertion = await forwardAssertion(actor, authorizedRequest.method, url, body);
    const upstream = await fetch(url, { method: authorizedRequest.method, body, cache: "no-store", redirect: "error",
      headers: { "X-CampusNet-Assertion": assertion, ...(writing ? { "Content-Type": "application/json" } : {}) },
      signal: AbortSignal.timeout(8000) });
    const headers = new Headers({ "Cache-Control": "no-store" });
    for (const key of ["content-type", "x-request-id", "retry-after"]) {
      const value = upstream.headers.get(key);
      if (value) headers.set(key, value);
    }
    return new Response(upstream.body, { status: upstream.status, headers });
  }, requiredPermission(request.method, path))(request);
}

export const GET = proxy;
export const POST = proxy;
export const PATCH = proxy;
