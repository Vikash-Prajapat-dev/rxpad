import { NextResponse } from "next/server";
import { withRole } from "@/lib/api";
import { audit } from "@/lib/audit";
import { deletePatient } from "@/lib/patient-data";

export const DELETE = withRole<{ id: string }>(["ADMIN"], async (_request, user, { params }) => {
  const { id } = await params;
  const result = await deletePatient(user.clinicId, id);
  await audit(user.id, "patient.delete", "patient", id, result);
  return NextResponse.json({ deleted: true, ...result });
});
