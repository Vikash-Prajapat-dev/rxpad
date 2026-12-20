import { audit } from "@/lib/audit";
import { NextResponse } from "next/server";
import { assertNotDemo, withRole } from "@/lib/api";
import { prisma } from "@/lib/db";
import { hintSchema } from "@/lib/schemas";

export const POST = withRole(["ADMIN"], async (request, user) => {
  assertNotDemo();
  const data = hintSchema.parse(await request.json());
  const hint = await prisma.interactionHint.create({ data });
  await audit(user.id, "hint.create", "hint", hint.id);
  return NextResponse.json({ hint }, { status: 201 });
});
