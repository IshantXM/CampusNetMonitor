import { PrismaClient } from "@prisma/client";

const database = new PrismaClient({ datasourceUrl: process.env.AUTH_MIGRATION_URL });
const runtime = '"campusnet_runtime"';

async function grant() {
  await database.$executeRawUnsafe(`REVOKE ALL ON SCHEMA security FROM PUBLIC`);
  await database.$executeRawUnsafe(`GRANT USAGE ON SCHEMA security TO ${runtime}`);
  for (const [table, privileges] of [
    ["User", "SELECT, INSERT, UPDATE"], ["Session", "SELECT, INSERT, UPDATE"],
    ["RefreshToken", "SELECT, INSERT, UPDATE"], ["LoginBucket", "SELECT, INSERT, UPDATE"],
    ["Building", "SELECT, INSERT, UPDATE"], ["Device", "SELECT, INSERT, UPDATE"],
    ["Alert", "SELECT, INSERT, UPDATE"], ["DeviceCommand", "SELECT, INSERT"], ["AuditLog", "SELECT, INSERT"],
  ] as const) {
  await database.$executeRawUnsafe(`REVOKE ALL ON security."${table}" FROM PUBLIC`);
    await database.$executeRawUnsafe(`GRANT ${privileges} ON security."${table}" TO ${runtime}`);
  }
  await database.$executeRawUnsafe(`REVOKE ALL ON security."User" FROM ${runtime}`);
  await database.$executeRawUnsafe(`GRANT SELECT, INSERT ON security."User" TO ${runtime}`);
  await database.$executeRawUnsafe(`GRANT UPDATE ("failedLoginAttempts", "lockedUntil", role, "isActive") ON security."User" TO ${runtime}`);
  await database.$executeRawUnsafe(`REVOKE ALL ON security."Session" FROM ${runtime}`);
  await database.$executeRawUnsafe(`GRANT SELECT, INSERT ON security."Session" TO ${runtime}`);
  await database.$executeRawUnsafe(`GRANT UPDATE ("revokedAt") ON security."Session" TO ${runtime}`);
  await database.$executeRawUnsafe(`REVOKE ALL ON security."RefreshToken" FROM ${runtime}`);
  await database.$executeRawUnsafe(`GRANT SELECT, INSERT ON security."RefreshToken" TO ${runtime}`);
  await database.$executeRawUnsafe(`GRANT UPDATE ("revokedAt") ON security."RefreshToken" TO ${runtime}`);
  await database.$executeRawUnsafe(`REVOKE ALL ON security."LoginBucket" FROM ${runtime}`);
  await database.$executeRawUnsafe(`GRANT SELECT, INSERT ON security."LoginBucket" TO ${runtime}`);
  await database.$executeRawUnsafe(`GRANT UPDATE (attempts) ON security."LoginBucket" TO ${runtime}`);
  await database.$executeRawUnsafe(`REVOKE ALL ON security."Building" FROM ${runtime}`);
  await database.$executeRawUnsafe(`GRANT SELECT, INSERT ON security."Building" TO ${runtime}`);
  await database.$executeRawUnsafe(`REVOKE ALL ON security."Device" FROM ${runtime}`);
  await database.$executeRawUnsafe(`GRANT SELECT, INSERT ON security."Device" TO ${runtime}`);
  await database.$executeRawUnsafe(`GRANT UPDATE ("deletedAt") ON security."Device" TO ${runtime}`);
  await database.$executeRawUnsafe(`REVOKE ALL ON security."Alert" FROM ${runtime}`);
  await database.$executeRawUnsafe(`GRANT SELECT, INSERT ON security."Alert" TO ${runtime}`);
  await database.$executeRawUnsafe(`GRANT UPDATE ("resolvedAt") ON security."Alert" TO ${runtime}`);
  await database.$executeRawUnsafe(`REVOKE ALL ON security."DeviceCommand" FROM ${runtime}`);
  await database.$executeRawUnsafe(`GRANT SELECT, INSERT ON security."DeviceCommand" TO ${runtime}`);
  await database.$executeRawUnsafe(`REVOKE ALL ON security."AuditLog" FROM ${runtime}`);
  await database.$executeRawUnsafe(`GRANT SELECT, INSERT ON security."AuditLog" TO ${runtime}`);
}

grant().catch(() => { console.error("Could not grant the application database role"); process.exitCode = 1; })
  .finally(() => database.$disconnect());
