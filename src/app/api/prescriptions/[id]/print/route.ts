import { NextResponse } from "next/server";
import { withRole } from "@/lib/api";
import { lockPrescription } from "@/lib/prescriptions";
import { lockSchema } from "@/lib/schemas";

/** Lock and mark printed. */
export const POST = withRole<{ id: string }>(["DOCTOR"], async (request, user, { params }) => {
  const { updatedAt } = lockSchema.parse(await request.json());
  return NextResponse.json({ prescription: await lockPrescription(user, (await params).id, updatedAt) });
});
