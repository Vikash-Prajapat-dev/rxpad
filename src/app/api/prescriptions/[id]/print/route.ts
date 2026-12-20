import { audit } from "@/lib/audit";
import { NextResponse } from "next/server";
import { withRole } from "@/lib/api";
import { lockPrescription } from "@/lib/prescriptions";
import { warningsFor } from "@/lib/warnings";
import { lockSchema } from "@/lib/schemas";

/** Lock and mark printed. */
export const POST = withRole<{ id: string }>(["DOCTOR"], async (request, user, { params }) => {
  const { updatedAt } = lockSchema.parse(await request.json());
  const prescription = await lockPrescription(user, (await params).id, updatedAt);
  // What the doctor locked despite, so an override can be traced.
  const warnings = await warningsFor(user.clinicId, prescription.id);
  await audit(user.id, "prescription.lock", "prescription", prescription.id, { warnings });
  return NextResponse.json({ prescription });
});
