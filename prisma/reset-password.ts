/**
 * For a forgotten password when no admin can sign in. Run on the clinic PC:
 *   docker compose exec app npx tsx prisma/reset-password.ts 9876543210
 */
import { randomBytes } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../src/lib/password";

const prisma = new PrismaClient();

async function main() {
  const phone = process.argv[2] ?? "";
  const user = await prisma.user.findUnique({ where: { phone } });
  if (!user) throw new Error(`No user has the phone number "${phone}".`);

  const password = randomBytes(9).toString("base64url");
  await prisma.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(password) } });
  await prisma.auditLog.create({
    data: { action: "user.password_reset", entity: "user", entityId: user.id, meta: { from: "command line" } },
  });
  console.log(`New password for ${user.name} (${user.role}): ${password}`);
  if (!user.active) console.log("This account is deactivated, so it still cannot sign in.");
  console.log("Sign in and change it under My profile. A lock after wrong guesses ends within 15 minutes.");
}

main()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
