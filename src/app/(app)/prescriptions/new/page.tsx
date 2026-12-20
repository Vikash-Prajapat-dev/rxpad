import { audit } from "@/lib/audit";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { Editor } from "@/components/prescription/editor";
import { PatientSummary } from "@/components/prescription/patient-summary";
import { emptyDraft, toRow } from "@/components/prescription/types";
import { ApiError } from "@/lib/api";
import { formatDate } from "@/lib/dates";
import { findPatient } from "@/lib/patients";
import { lastPrescription } from "@/lib/prescriptions";
import { requireUser } from "@/lib/session";
import { editorContext } from "../load";

export default async function NewPrescriptionPage({
  searchParams,
}: {
  searchParams: Promise<{ patientId?: string; repeat?: string }>;
}) {
  const user = await requireUser(["DOCTOR", "ASSISTANT"]);
  const { patientId = "", repeat } = await searchParams;
  const patient = await findPatient(user.clinicId, patientId).catch((error) => {
    if (error instanceof ApiError) notFound();
    throw error;
  });
  await audit(user.id, "patient.view", "patient", patient.id);
  const t = await getTranslations("rx");
  const { doctors, ...context } = await editorContext(user, patient, new Date());
  const isDoctor = user.role === "DOCTOR";
  const active = doctors.filter((d) => d.active);
  // With one doctor in the clinic there is nothing to choose.
  const doctorId = isDoctor ? user.id : active.length === 1 ? active[0].id : "";

  // Medicines and advice are repeated; today's complaints and findings are not.
  const last = repeat ? await lastPrescription(user.clinicId, patient.id) : null;
  const initial = {
    ...emptyDraft,
    doctorId,
    advice: last?.advice ?? "",
    rows: last?.items.map((item) => toRow(item, item.id)) ?? [],
  };

  return (
    <>
      <Link href={`/patients/${patient.id}`} className="-mb-4 text-sm underline">
        ← {t("newTitle")}
      </Link>
      <PatientSummary patient={patient} />
      {last && (
        <p className="rounded-md border border-primary p-3 text-sm">
          {t("copiedFrom", {
            number: `${last.year}/${last.number}`,
            date: formatDate(last.createdAt, await getLocale()),
            status: (await getTranslations("status"))(last.status),
          })}
        </p>
      )}
      <Editor
        {...context}
        key={last?.id ?? "blank"}
        patientId={patient.id}
        doctors={active}
        chooseDoctor={!isDoctor}
        initial={initial}
        unsaved={Boolean(last)}
      />
    </>
  );
}
