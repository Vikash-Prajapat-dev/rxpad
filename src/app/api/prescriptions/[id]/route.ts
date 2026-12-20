import { NextResponse } from "next/server";
import { withRole } from "@/lib/api";
import { updatePrescription } from "@/lib/prescriptions";
import { prescriptionUpdateSchema } from "@/lib/schemas";

export const PATCH = withRole<{ id: string }>(["DOCTOR", "ASSISTANT"], async (request, user, { params }) => {
  const input = prescriptionUpdateSchema.parse(await request.json());
  return NextResponse.json({ prescription: await updatePrescription(user, (await params).id, input) });
});
