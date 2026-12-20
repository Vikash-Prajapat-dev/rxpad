import type { Prisma } from "@prisma/client";
import { headers } from "next/headers";
import { prisma } from "@/lib/db";
import { isDemo } from "@/lib/demo";

/**
 * Records who did what. Keep names, phone numbers and medical text out of
 * `meta`: the log outlives anonymising. A failure is logged and does not stop
 * the doctor's work.
 */
export async function audit(
  actorUserId: string | null,
  action: string,
  entity: string,
  entityId: string | null = null,
  meta?: Prisma.InputJsonValue,
) {
  let ip: string | null = null;
  try {
    if (!isDemo()) ip = (await headers()).get("x-forwarded-for")?.split(",")[0].trim().slice(0, 45) ?? null;
  } catch {
    // Not inside a request, as in the nightly job.
  }
  try {
    await prisma.auditLog.create({ data: { actorUserId, action, entity, entityId, ip, meta } });
  } catch (error) {
    console.error("Audit log write failed", action, entity, error);
  }
}
