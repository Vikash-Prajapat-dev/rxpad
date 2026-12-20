import { audit } from "@/lib/audit";
import { NextResponse } from "next/server";
import { withRole } from "@/lib/api";
import { revisePrescription } from "@/lib/prescriptions";

export const POST = withRole<{ id: string }>(["DOCTOR"], async (_request, user, { params }) => {
  const { id } = await params;
  const prescription = await revisePrescription(user, id);
  await audit(user.id, "prescription.revise", "prescription", prescription.id, { from: id });
  return NextResponse.json({ prescription }, { status: 201 });
});
