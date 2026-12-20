import { NextResponse } from "next/server";
import { withRole } from "@/lib/api";
import { prisma } from "@/lib/db";
import { hintSchema } from "@/lib/schemas";

export const POST = withRole(["ADMIN"], async (request) => {
  const data = hintSchema.parse(await request.json());
  return NextResponse.json({ hint: await prisma.interactionHint.create({ data }) }, { status: 201 });
});
