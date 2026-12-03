import { randomUUID } from "node:crypto";
import { isIP } from "node:net";
import { NextResponse, type NextRequest } from "next/server";
import { Prisma } from "@prisma/client";
import { z, type ZodType } from "zod";
import { securityEnv } from "./env";

export class HttpError extends Error {
  constructor(readonly status: number, readonly code: string, message: string) { super(message); }
}
export const unauthorized = () => new HttpError(401, "UNAUTHORIZED", "Sign in to continue");
export const forbidden = () => new HttpError(403, "FORBIDDEN", "You are not permitted to perform this action");
export const notFound = () => new HttpError(404, "NOT_FOUND", "Resource not found");

export function respond<T>(payload: T, status = 200) {
  return NextResponse.json(payload, { status, headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
}

export async function boundary(handler: () => Promise<Response>) {
  const requestId = randomUUID();
  let response: Response;
  try { response = await handler(); }
  catch (error) {
    if (error instanceof HttpError) {
      response = respond({ error: error.code, detail: error.message, request_id: requestId }, error.status);
      if (error.status === 429) response.headers.set("Retry-After", "900");
    } else if (error instanceof Prisma.PrismaClientKnownRequestError && ["P2002", "P2034"].includes(error.code)) {
      response = respond({ error: "CONFLICT", detail: "The resource changed or already exists", request_id: requestId }, 409);
    } else {
      // Never log credential inputs, database error messages, or the raw exception.
      const databaseCode = error instanceof Prisma.PrismaClientInitializationError ? error.errorCode
        : error instanceof Prisma.PrismaClientKnownRequestError ? error.code : undefined;
      console.error(JSON.stringify({ requestId, kind: error instanceof Error ? error.name : "UnknownError",
        ...(databaseCode && /^P\d{4}$/.test(databaseCode) ? { databaseCode } : {}) }));
      response = respond({ error: "SERVICE_UNAVAILABLE", detail: "Request could not be completed", request_id: requestId }, 503);
    }
  }
  response.headers.set("X-Request-ID", requestId);
  response.headers.set("Cache-Control", "no-store");
  return response;
}

export function requireOrigin(request: NextRequest) {
  if (request.headers.get("origin") !== securityEnv().WEB_PUBLIC_ORIGIN) throw forbidden();
}

export function clientIp(request: NextRequest): string | null {
  const header = securityEnv().TRUSTED_CLIENT_IP_HEADER;
  const value = header ? request.headers.get(header) : null;
  return value && isIP(value) ? value : null;
}

export async function payloadBytes(request: NextRequest) {
  if (request.headers.get("content-type")?.split(";", 1)[0].trim().toLowerCase() !== "application/json") {
    throw new HttpError(415, "UNSUPPORTED_MEDIA_TYPE", "Send application/json");
  }
  const reader = request.body?.getReader();
  const buffer = new Uint8Array(8192);
  let offset = 0;
  if (reader) {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (offset + value.length > buffer.length) {
        void reader.cancel().catch(() => {});
        throw new HttpError(413, "PAYLOAD_TOO_LARGE", "Request body is too large");
      }
      buffer.set(value, offset); offset += value.length;
    }
  }
  return buffer.slice(0, offset);
}

export async function payload<T>(request: NextRequest, schema: ZodType<T>) {
  const bytes = await payloadBytes(request);
  let value: unknown;
  try { value = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)); }
  catch { throw new HttpError(400, "INVALID_JSON", "Malformed JSON request"); }
  return validated(schema, value);
}

export function validated<T>(schema: ZodType<T>, value: unknown) {
  const result = schema.safeParse(value);
  if (!result.success) throw new HttpError(422, "VALIDATION_ERROR", "Check the submitted inputs");
  return result.data;
}

export const resourceId = z.uuid();
