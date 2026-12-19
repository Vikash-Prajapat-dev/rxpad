import { NextResponse } from "next/server";
import { withRole } from "@/lib/api";
import { prisma } from "@/lib/db";
import { searchDrugs } from "@/lib/drugs";
import { drugSchema } from "@/lib/schemas";

export const GET = withRole(["ADMIN", "DOCTOR", "ASSISTANT"], async (request) => {
  const query = new URL(request.url).searchParams.get("q") ?? "";
  return NextResponse.json({ drugs: await searchDrugs(query) });
});

export const POST = withRole(["ADMIN"], async (request) => {
  const data = drugSchema.parse(await request.json());
  return NextResponse.json({ drug: await prisma.drug.create({ data }) }, { status: 201 });
});
