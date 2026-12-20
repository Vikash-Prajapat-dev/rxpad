import type { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { DEMO_PASSWORD, isDemo } from "./demo";
import { DEMO_CLINIC_ID, seedCatalogue, seedDemoClinic } from "./demo-seed";

/**
 * Deletes everything and seeds the demo again. Refuses outside demo mode, and
 * on a database that holds any clinic other than the demo one.
 */
export async function resetDemo(db: PrismaClient) {
  if (!isDemo()) throw new Error("Not in demo mode: nothing was deleted");
  if ((await db.clinic.count({ where: { id: { not: DEMO_CLINIC_ID } } })) > 0) {
    throw new Error("This database has a clinic that is not the demo: nothing was deleted");
  }
  const hash = await bcrypt.hash(DEMO_PASSWORD, 12);

  // All or nothing, so a failure part way cannot leave the demo empty.
  await db.$transaction(
    async (tx) => {
      await tx.auditLog.deleteMany();
      await tx.prescriptionItem.deleteMany();
      await tx.prescription.deleteMany();
      await tx.template.deleteMany();
      await tx.patient.deleteMany();
      await tx.interactionHint.deleteMany();
      await tx.drug.deleteMany();
      await tx.user.deleteMany();
      await tx.clinic.deleteMany();
      await seedCatalogue(tx);
      await seedDemoClinic(tx, async () => hash);
    },
    { timeout: 45_000 },
  );
}
