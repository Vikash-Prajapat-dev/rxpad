import { NextResponse } from "next/server";
import { withRole } from "@/lib/api";
import { addFavourite, listTemplates } from "@/lib/drugs";
import { favouriteSchema } from "@/lib/schemas";

export const GET = withRole(["DOCTOR"], async (_request, user) =>
  NextResponse.json({ templates: await listTemplates(user.id) }),
);

// Full prescription templates are added here in Phase 4.
export const POST = withRole(["DOCTOR"], async (request, user) => {
  const { drugId } = favouriteSchema.parse(await request.json());
  return NextResponse.json({ template: await addFavourite(user.id, drugId) }, { status: 201 });
});
