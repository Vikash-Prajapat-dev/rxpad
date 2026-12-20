import { audit } from "@/lib/audit";
import { NextResponse } from "next/server";
import { withRole } from "@/lib/api";
import { discardRevision, updatePrescription } from "@/lib/prescriptions";
import { prescriptionUpdateSchema } from "@/lib/schemas";

export const PATCH = withRole<{ id: string }>(["DOCTOR", "ASSISTANT"], async (request, user, { params }) => {
  const input = prescriptionUpdateSchema.parse(await request.json());
  const prescription = await updatePrescription(user, (await params).id, input);
  await audit(user.id, "prescription.update", "prescription", prescription.id);
  return NextResponse.json({ prescription });
});

export const DELETE = withRole<{ id: string }>(["DOCTOR"], async (_request, user, { params }) => {
  const { id } = await params;
  await discardRevision(user, id);
  await audit(user.id, "prescription.discard", "prescription", id);
  return NextResponse.json({ deleted: true });
});
