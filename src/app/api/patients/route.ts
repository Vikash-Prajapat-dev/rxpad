import { audit } from "@/lib/audit";
import { NextResponse } from "next/server";
import { withRole } from "@/lib/api";
import { createPatient, searchPatients } from "@/lib/patients";
import { newPatientSchema } from "@/lib/schemas";

export const GET = withRole(["ADMIN", "DOCTOR", "ASSISTANT"], async (request, user) => {
  const query = new URL(request.url).searchParams.get("q") ?? "";
  const patients = await searchPatients(user.clinicId, query);
  await audit(user.id, "patients.list", "patient", null, { searched: Boolean(query) });
  return NextResponse.json({ patients });
});

export const POST = withRole(["ADMIN", "DOCTOR", "ASSISTANT"], async (request, user) => {
  const { consent: _required, ...data } = newPatientSchema.parse(await request.json());
  const patient = await createPatient(user.clinicId, data);
  await audit(user.id, "patient.create", "patient", patient.id);
  return NextResponse.json({ patient }, { status: 201 });
});
