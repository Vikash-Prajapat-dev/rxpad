import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Editor } from "@/components/prescription/editor";
import { PatientSummary } from "@/components/prescription/patient-summary";
import { ApiError } from "@/lib/api";
import { findPatient } from "@/lib/patients";
import { requireUser } from "@/lib/session";
import { editorContext } from "../load";

export default async function NewPrescriptionPage({
  searchParams,
}: {
  searchParams: Promise<{ patientId?: string }>;
}) {
  const user = await requireUser(["DOCTOR", "ASSISTANT"]);
  const { patientId = "" } = await searchParams;
  const patient = await findPatient(user.clinicId, patientId).catch((error) => {
    if (error instanceof ApiError) notFound();
    throw error;
  });
  const t = await getTranslations("rx");
  const context = await editorContext(user, patient.name, new Date());
  const isDoctor = user.role === "DOCTOR";
  const active = context.doctors.filter((d) => d.active);
  // With one doctor in the clinic there is nothing to choose.
  const doctorId = isDoctor ? user.id : active.length === 1 ? active[0].id : "";

  return (
    <>
      <Link href={`/patients/${patient.id}`} className="-mb-4 text-sm underline">
        ← {t("newTitle")}
      </Link>
      <PatientSummary patient={patient} />
      <Editor
        patientId={patient.id}
        header={context.header}
        doctors={active}
        chooseDoctor={!isDoctor}
        today={context.today}
        initial={{ doctorId, complaints: "", diagnosis: "", advice: "", followUpDate: "", vitals: {}, rows: [] }}
      />
    </>
  );
}
