const getRoutes = /^(dashboard\/summary|incidents(?:\/[\w-]+)?|models\/active(?:\/evaluation)?|reports\/[\w-]+)$/;
const postRoutes = /^(reports|diagnoses|incidents\/[\w-]+\/(status|notes))$/;

async function proxy(request: Request, context: { params: Promise<{ segments: string[] }> }) {
  const path = (await context.params).segments.join("/");
  const writing = request.method === "POST";
  if (!(writing ? postRoutes : getRoutes).test(path)) return Response.json({ detail: "Not found" }, { status: 404 });
  let body: Uint8Array<ArrayBuffer> | undefined;
  try {
    if (writing) {
      if (request.headers.get("origin") && request.headers.get("origin") !== new URL(request.url).origin) {
        // Behind TLS termination, set the exact external origin rather than trusting forwarded headers.
        if (request.headers.get("origin") !== process.env.WEB_PUBLIC_ORIGIN) {
          return Response.json({ detail: "Cross-origin mutation not accepted" }, { status: 403 });
        }
      }
      if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
        return Response.json({ detail: "Send application/json" }, { status: 415 });
      }
      const reader = request.body?.getReader();
      const buffer = new Uint8Array(8192);
      let offset = 0;
      if (reader) {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value.length + offset > buffer.length) {
            void reader.cancel().catch(() => {});
            return Response.json({ detail: "Request body is too large" }, { status: 413 });
          }
          buffer.set(value, offset);
          offset += value.length;
        }
      }
      body = buffer.slice(0, offset);
    }
    const url = new URL(`/api/v1/${path}`, process.env.API_INTERNAL_URL ?? "http://127.0.0.1:8000");
    url.search = new URL(request.url).search;
    const upstream = await fetch(url, { method: request.method, body, cache: "no-store", redirect: "error",
      headers: writing ? { "Content-Type": "application/json" } : {}, signal: AbortSignal.timeout(8000) });
    const headers = new Headers({ "Cache-Control": "no-store" });
    for (const key of ["content-type", "x-request-id", "retry-after"]) {
      const value = upstream.headers.get(key);
      if (value) headers.set(key, value);
    }
    return new Response(upstream.body, { status: upstream.status, headers });
  } catch {
    return Response.json({ detail: "The API is unavailable. Retry shortly." }, { status: 503 });
  }
}

export const GET = proxy;
export const POST = proxy;
