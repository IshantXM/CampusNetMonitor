import { PrismaClient } from "@prisma/client";
import { securityEnv } from "./env";

const runtime = globalThis as typeof globalThis & { campusnetPrisma?: PrismaClient };

export function database() {
  return runtime.campusnetPrisma ??= new PrismaClient({ datasourceUrl: securityEnv().AUTH_DATABASE_URL });
}
