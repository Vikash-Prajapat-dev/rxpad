import { NextResponse } from "next/server";
import { withRole } from "@/lib/api";
import { removeTemplate } from "@/lib/drugs";

export const DELETE = withRole<{ id: string }>(["DOCTOR"], async (_request, user, context) => {
  await removeTemplate(user.id, (await context.params).id);
  return NextResponse.json({ deleted: true });
});
