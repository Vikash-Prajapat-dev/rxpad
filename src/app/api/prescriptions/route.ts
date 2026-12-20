import { audit } from "@/lib/audit";
import { NextResponse } from "next/server";
import { withRole } from "@/lib/api";
import { createPrescription } from "@/lib/prescriptions";
import { prescriptionSchema } from "@/lib/schemas";

export const POST = withRole(["DOCTOR", "ASSISTANT"], async (request, user) => {
  const input = prescriptionSchema.parse(await request.json());
  const prescription = await createPrescription(user, input);
  await audit(user.id, "prescription.create", "prescription", prescription.id);
  return NextResponse.json({ prescription }, { status: 201 });
});
