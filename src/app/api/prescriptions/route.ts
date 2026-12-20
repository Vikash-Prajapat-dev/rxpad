import { NextResponse } from "next/server";
import { withRole } from "@/lib/api";
import { createPrescription } from "@/lib/prescriptions";
import { prescriptionSchema } from "@/lib/schemas";

export const POST = withRole(["DOCTOR", "ASSISTANT"], async (request, user) => {
  const input = prescriptionSchema.parse(await request.json());
  return NextResponse.json({ prescription: await createPrescription(user, input) }, { status: 201 });
});
