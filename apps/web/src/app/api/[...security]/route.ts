import type { NextRequest } from "next/server";
import { dispatch } from "@/lib/security/endpoints";

async function route(request: NextRequest, context: { params: Promise<{ security: string[] }> }) {
  const result = await dispatch(request, (await context.params).security);
  result.headers.set("X-Content-Type-Options", "nosniff");
  result.headers.set("Cache-Control", "no-store");
  return result;
}

export const GET = route;
export const HEAD = route;
export const OPTIONS = route;
export const POST = route;
export const PATCH = route;
export const DELETE = route;
