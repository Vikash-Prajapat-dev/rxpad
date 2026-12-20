/**
 * Safe to run more than once: rows that already exist are left as they are,
 * so edits made in the app are never overwritten.
 */
import { randomBytes } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { DEMO_PASSWORD, isDemo } from "../src/lib/demo";
import { DEMO_USERS, seedCatalogue, seedDemoClinic } from "../src/lib/demo-seed";

const prisma = new PrismaClient();

function initialPassword() {
  // The public demo shows its password on the sign-in page.
  if (isDemo()) return { chosen: true, password: DEMO_PASSWORD };
  const chosen = process.env.SEED_PASSWORD;
  if (chosen && chosen.length < 8) {
    throw new Error("SEED_PASSWORD must be at least 8 characters");
  }
  return { chosen: Boolean(chosen), password: chosen || randomBytes(9).toString("base64url") };
}

const passwordNote = ({ chosen, password }: ReturnType<typeof initialPassword>) =>
  chosen ? isDemo() ? "The password is the public demo password." : "The password is SEED_PASSWORD from .env." : `Password (shown only once): ${password}`;

async function createFirstAdmin() {
  if ((await prisma.user.count({ where: { role: "ADMIN" } })) > 0) return;
  const phone = process.env.ADMIN_PHONE ?? "";
  if (!/^\d{10}$/.test(phone)) {
    throw new Error("Set ADMIN_PHONE in .env to a 10 digit number to create the first admin");
  }
  const initial = initialPassword();
  const clinic = await prisma.clinic.create({
    data: { name: "My Clinic", address: "Set the address", phone },
  });
  await prisma.user.create({
    data: {
      clinicId: clinic.id,
      name: "Admin",
      phone,
      role: "ADMIN",
      passwordHash: await bcrypt.hash(initial.password, 12),
    },
  });
  console.log(`Admin created for phone ${phone}. ${passwordNote(initial)}`);
}

async function main() {
  const added = await seedCatalogue(prisma);
  console.log(`Drugs added: ${added.drugs}. Interaction hints added: ${added.hints}.`);

  if (process.env.SEED_DEMO === "false") {
    console.log("SEED_DEMO=false: skipped demo clinic, users and patients.");
    await createFirstAdmin();
    return;
  }

  const initial = initialPassword();
  const demo = await seedDemoClinic(prisma, () => bcrypt.hash(initial.password, 12));
  if (demo.users > 0) {
    console.log(`Demo users added: ${demo.users} (phones ${DEMO_USERS[0].phone} to ${DEMO_USERS.at(-1)?.phone}).`);
    console.log(passwordNote(initial));
  }
  console.log(`Demo patients added: ${demo.patients}.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
