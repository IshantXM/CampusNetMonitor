import { PrismaClient } from "@prisma/client";
import { hash } from "@node-rs/argon2";
import { z } from "zod";

const seedEnv = z.object({
  INITIAL_ADMIN_EMAIL: z.email().max(254).transform(value => value.toLowerCase()),
  INITIAL_ADMIN_PASSWORD: z.string().min(16).max(128),
});
const db = new PrismaClient();

async function seed() {
  await db.$transaction(async tx => {
    await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(80291142)`;
    const existingAdminCount = await tx.user.count({ where: { role: "SUPER_ADMIN", isActive: true } });
    if (!existingAdminCount) {
      const parsed = seedEnv.safeParse(process.env);
      if (!parsed.success) throw new Error("Set INITIAL_ADMIN_EMAIL and a unique INITIAL_ADMIN_PASSWORD (16–128 characters)");
      const { INITIAL_ADMIN_EMAIL: email, INITIAL_ADMIN_PASSWORD: password } = parsed.data;
      const passwordHash = await hash(password, { algorithm: 2, memoryCost: 65536, timeCost: 3, parallelism: 1 }); // Argon2id
      const created = await tx.user.create({ data: { email, passwordHash, role: "SUPER_ADMIN" } });
      await tx.auditLog.create({ data: { userId: created.id, role: created.role, action: "user:bootstrap", targetResourceId: created.id } });
    }
    const fixtures = [
      ["Engineering Block", "AP-ENG-FL2", "ONLINE", null],
      ["Central Library", "AP-LIB-FL1", "OFFLINE", "Simulated Central Library access point (AP-LIB-FL1) is offline"],
      ["Student Centre", "AP-CENTRE-GF", "ONLINE", null],
      ["Engineering Lab Wing", "AP-ENG-FL3", "MAINTENANCE", "Simulated Engineering Lab Wing access point (AP-ENG-FL3) is in maintenance"],
    ] as const;
    for (const [index, [name, deviceName, status, alertTitle]] of fixtures.entries()) {
      const building = await tx.building.upsert({ where: { name }, create: { name }, update: {} });
      const device = await tx.device.upsert({ where: { name: deviceName }, update: {}, create: {
        name: deviceName, buildingId: building.id, status,
        ipAddress: `192.0.2.${index + 10}`, macAddress: `02:00:5e:00:00:0${index}`, firmwareVersion: "demo-1.0",
      } });
      if (alertTitle && !await tx.alert.count({ where: { deviceId: device.id } })) {
        await tx.alert.create({ data: { deviceId: device.id, title: alertTitle } });
      }
    }
  });
}

seed().catch(() => { console.error("Security bootstrap failed"); process.exitCode = 1; }).finally(() => db.$disconnect());
