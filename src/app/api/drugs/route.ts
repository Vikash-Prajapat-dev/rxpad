import { audit } from "@/lib/audit";
import { NextResponse } from "next/server";
import { assertNotDemo, withRole } from "@/lib/api";
import { prisma } from "@/lib/db";
import { searchDrugs } from "@/lib/drugs";
import { drugSchema } from "@/lib/schemas";

export const GET = withRole(["ADMIN", "DOCTOR", "ASSISTANT"], async (request) => {
  const query = new URL(request.url).searchParams.get("q") ?? "";
  return NextResponse.json({ drugs: await searchDrugs(query) });
});

export const POST = withRole(["ADMIN"], async (request, user) => {
  assertNotDemo();
  const data = drugSchema.parse(await request.json());
  const drug = await prisma.drug.create({ data });
  await audit(user.id, "drug.create", "drug", drug.id);
  return NextResponse.json({ drug }, { status: 201 });
});
