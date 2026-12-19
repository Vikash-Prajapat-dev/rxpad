import type { Role } from "@prisma/client";
import { redirect } from "next/navigation";
import { cache } from "react";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { passwordFingerprint } from "@/lib/password";

/**
 * The signed-in user, read from the database on every request so that a
 * deactivated account or a changed password takes effect at once.
 */
export const getCurrentUser = cache(async () => {
  const session = await auth();
  if (!session?.uid) return null;
  const user = await prisma.user.findUnique({ where: { id: session.uid } });
  if (!user?.active || passwordFingerprint(user.passwordHash) !== session.pv) return null;
  const { passwordHash: _omitted, ...safeUser } = user;
  return safeUser;
});

export type CurrentUser = NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>;

/** For pages and server actions. API routes use withRole from lib/api. */
export async function requireUser(roles?: Role[]): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (roles && !roles.includes(user.role)) redirect("/dashboard");
  return user;
}
