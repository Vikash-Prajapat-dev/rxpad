import { NextResponse } from "next/server";
import { withRole } from "@/lib/api";
import { createPatient, searchPatients } from "@/lib/patients";
import { newPatientSchema } from "@/lib/schemas";

export const GET = withRole(["ADMIN", "DOCTOR", "ASSISTANT"], async (request, user) => {
  const query = new URL(request.url).searchParams.get("q") ?? "";
  return NextResponse.json({ patients: await searchPatients(user.clinicId, query) });
});

export const POST = withRole(["ADMIN", "DOCTOR", "ASSISTANT"], async (request, user) => {
  const { consent: _required, ...data } = newPatientSchema.parse(await request.json());
  return NextResponse.json({ patient: await createPatient(user.clinicId, data) }, { status: 201 });
});
