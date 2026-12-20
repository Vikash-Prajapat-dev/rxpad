import { audit } from "@/lib/audit";
import { NextResponse } from "next/server";
import { assertNotDemo, withRole } from "@/lib/api";
import { prisma } from "@/lib/db";
import { drugSchema } from "@/lib/schemas";

export const PATCH = withRole<{ id: string }>(["ADMIN"], async (request, user, context) => {
  assertNotDemo();
  const body = (await request.json()) as Record<string, unknown>;
  // Parse everything, then keep only the fields sent, so defaults cannot wipe values.
  const parsed = drugSchema.partial().parse(body);
  const data = Object.fromEntries(Object.entries(parsed).filter(([field]) => field in body));
  const { id } = await context.params;
  const drug = await prisma.drug.update({ where: { id }, data });
  await audit(user.id, "drug.update", "drug", id);
  return NextResponse.json({ drug });
});
