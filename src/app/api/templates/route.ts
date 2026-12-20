import { NextResponse } from "next/server";
import { z } from "zod";
import { withRole } from "@/lib/api";
import { addFavourite, listTemplates, saveTemplate } from "@/lib/drugs";
import { favouriteSchema, templateSchema } from "@/lib/schemas";

const bodySchema = z.discriminatedUnion("kind", [favouriteSchema, templateSchema]);

export const GET = withRole(["DOCTOR"], async (_request, user) =>
  NextResponse.json({ templates: await listTemplates(user.id) }),
);

export const POST = withRole(["DOCTOR"], async (request, user) => {
  const body = bodySchema.parse(await request.json());
  const template =
    body.kind === "FAVOURITE"
      ? await addFavourite(user.id, body.drugId)
      : await saveTemplate(user.id, body.name, body.items);
  return NextResponse.json({ template }, { status: 201 });
});
