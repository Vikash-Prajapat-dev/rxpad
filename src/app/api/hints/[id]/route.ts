import { audit } from "@/lib/audit";
import { NextResponse } from "next/server";
import { withRole } from "@/lib/api";
import { prisma } from "@/lib/db";
import { hintSchema } from "@/lib/schemas";

export const PATCH = withRole<{ id: string }>(["ADMIN"], async (request, user, { params }) => {
  const data = hintSchema.parse(await request.json());
  const hint = await prisma.interactionHint.update({ where: { id: (await params).id }, data });
  await audit(user.id, "hint.update", "hint", hint.id);
  return NextResponse.json({ hint });
});

export const DELETE = withRole<{ id: string }>(["ADMIN"], async (_request, user, { params }) => {
  const { id } = await params;
  await prisma.interactionHint.delete({ where: { id } });
  await audit(user.id, "hint.delete", "hint", id);
  return NextResponse.json({ deleted: true });
});
