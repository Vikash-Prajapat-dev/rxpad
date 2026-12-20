import { NextResponse } from "next/server";
import { withRole } from "@/lib/api";
import { prisma } from "@/lib/db";
import { hintSchema } from "@/lib/schemas";

export const PATCH = withRole<{ id: string }>(["ADMIN"], async (request, _user, { params }) => {
  const data = hintSchema.parse(await request.json());
  const hint = await prisma.interactionHint.update({ where: { id: (await params).id }, data });
  return NextResponse.json({ hint });
});

export const DELETE = withRole<{ id: string }>(["ADMIN"], async (_request, _user, { params }) => {
  await prisma.interactionHint.delete({ where: { id: (await params).id } });
  return NextResponse.json({ deleted: true });
});
