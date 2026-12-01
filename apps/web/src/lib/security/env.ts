import { z } from "zod";

const secret = z.string().regex(/^[0-9a-f]{64}$/i);
const envSchema = z.object({
  AUTH_DATABASE_URL: z.string().regex(/^postgres(?:ql)?:\/\//),
  AUTH_SIGNING_SECRET: secret,
  GATEWAY_SECRET: secret,
  WEB_PUBLIC_ORIGIN: z.url().refine(value => new URL(value).origin === value &&
    (value.startsWith("https://") || ["localhost", "127.0.0.1", "[::1]"].includes(new URL(value).hostname))),
  TRUSTED_CLIENT_IP_HEADER: z.preprocess(value => value === "" ? undefined : value,
    z.literal("x-campusnet-client-ip").optional()),
}).refine(env => env.AUTH_SIGNING_SECRET.toLowerCase() !== env.GATEWAY_SECRET.toLowerCase());

let cached: z.infer<typeof envSchema> | undefined;
export function securityEnv() {
  if (cached) return cached;
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) throw new Error("Invalid security environment: configure runtime database, distinct keys and a canonical origin");
  return cached = parsed.data;
}
