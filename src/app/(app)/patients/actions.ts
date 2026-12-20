"use server";

import { audit } from "@/lib/audit";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { formText, runAction, type ActionState } from "@/lib/action";
import { createPatient, updatePatient } from "@/lib/patients";
import { newPatientSchema, patientSchema, splitAllergies } from "@/lib/schemas";
import { requireUser } from "@/lib/session";

const patientFields = (formData: FormData) => ({
  name: formText(formData, "name"),
  phone: formText(formData, "phone"),
  age: formText(formData, "age") || undefined,
  sex: formText(formData, "sex"),
  weightKg: formText(formData, "weightKg"),
  allergies: splitAllergies(formText(formData, "allergies")),
});

export async function registerPatient(_state: ActionState, formData: FormData) {
  const user = await requireUser();
  let id = "";
  const result = await runAction(async () => {
    const { consent: _required, ...data } = newPatientSchema.parse({
      ...patientFields(formData),
      consent: formData.get("consent") === "on",
    });
    id = (await createPatient(user.clinicId, data)).id;
    await audit(user.id, "patient.create", "patient", id);
    return "";
  });
  // Outside runAction: redirect works by throwing.
  if (id) redirect(`/patients/${id}`);
  return result;
}

export async function savePatient(_state: ActionState, formData: FormData) {
  const user = await requireUser();
  return runAction(async () => {
    const id = formText(formData, "id");
    await updatePatient(user.clinicId, id, patientSchema.parse(patientFields(formData)));
    await audit(user.id, "patient.update", "patient", id);
    revalidatePath(`/patients/${id}`);
    return (await getTranslations("common"))("saved");
  });
}
