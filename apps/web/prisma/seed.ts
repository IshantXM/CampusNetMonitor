import { PrismaClient } from "@prisma/client";
import { hash } from "@node-rs/argon2";
import { z } from "zod";

const seedEnv = z.object({ INITIAL_ADMIN_EMAIL: z.email().max(254).transform(value => value.toLowerCase()),
  INITIAL_ADMIN_PASSWORD: z.string().min(16).max(128) });
const parsed = seedEnv.safeParse(process.env);
if (!parsed.success) throw new Error("Set INITIAL_ADMIN_EMAIL and a unique INITIAL_ADMIN_PASSWORD (16–128 characters)");
const db = new PrismaClient();

async function seed() {
  const { INITIAL_ADMIN_EMAIL: email, INITIAL_ADMIN_PASSWORD: password } = parsed.data!;
  const passwordHash = await hash(password, { algorithm: 2, memoryCost: 65536, timeCost: 3, parallelism: 1 }); // Argon2id
  await db.$transaction(async tx => {
    await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(80291142)`;
    if (!await tx.user.count({ where: { role: "SUPER_ADMIN", isActive: true } })) {
      const created = await tx.user.create({ data: { email, passwordHash, role: "SUPER_ADMIN" } });
      await tx.auditLog.create({ data: { userId: created.id, role: created.role, action: "user:bootstrap", targetResourceId: created.id } });
    } else if (!await tx.user.findUnique({ where: { email }, select: { id: true } })) {
      throw new Error("An active Super Admin exists; bootstrap will not create another default account");
    }
    const fixtures = [["Admin Block", "AP-ADMIN-GF"], ["CS Dept", "AP-CS-FL2"], ["Library", "AP-LIB-FL1"], ["Hostels", "AP-HOSTEL-A"]];
    for (const [index, [name, deviceName]] of fixtures.entries()) {
      const building = await tx.building.upsert({ where: { name }, create: { name }, update: {} });
      const device = await tx.device.upsert({ where: { name: deviceName }, update: {}, create: {
        name: deviceName, buildingId: building.id, status: index === 2 ? "OFFLINE" : "ONLINE",
        ipAddress: `192.0.2.${index + 10}`, macAddress: `02:00:5e:00:00:0${index}`, firmwareVersion: "demo-1.0",
      } });
      if (index === 2 && !await tx.alert.count({ where: { deviceId: device.id } })) {
        await tx.alert.create({ data: { deviceId: device.id, title: "Simulated library access point is offline" } });
      }
    }
  });
}

seed().catch(() => { console.error("Security bootstrap failed"); process.exitCode = 1; }).finally(() => db.$disconnect());
