import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Editor } from "@/components/prescription/editor";
import { PatientSummary } from "@/components/prescription/patient-summary";
import { findPatient } from "@/lib/patients";
import { findPrescription } from "@/lib/prescriptions";
import { computeQuantity } from "@/lib/quantity";
import { requireUser } from "@/lib/session";
import { editorContext } from "../load";

export default async function PrescriptionPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ saved?: string }>;
}) {
  const user = await requireUser(["DOCTOR", "ASSISTANT"]);
  const prescription = await findPrescription(user.clinicId, (await params).id);
  if (!prescription) notFound();
  const patient = await findPatient(user.clinicId, prescription.patientId);
  const t = await getTranslations("rx");
  const context = await editorContext(user, patient.name, prescription.createdAt);
  const vitals = (prescription.vitals ?? {}) as Record<string, string>;

  return (
    <>
      <Link href={`/patients/${patient.id}`} className="-mb-4 text-sm underline">
        ← {t("editTitle", { number: `${prescription.year}/${prescription.number}` })}
      </Link>
      <PatientSummary patient={patient} />
      {prescription.status !== "DRAFT" ? (
        <p className="rounded-md border p-3 text-sm">{t("readOnly")}</p>
      ) : (
        <Editor
          prescriptionId={prescription.id}
          patientId={patient.id}
          header={context.header}
          // Keep the named doctor listed even if since deactivated.
          doctors={context.doctors.filter((d) => d.active || d.id === prescription.doctorId)}
          chooseDoctor={user.role !== "DOCTOR"}
          today={context.today}
          justSaved={(await searchParams).saved === "1"}
          initial={{
            doctorId: prescription.doctorId,
            complaints: prescription.complaints ?? "",
            diagnosis: prescription.diagnosis ?? "",
            advice: prescription.advice ?? "",
            followUpDate: prescription.followUpDate?.toISOString().slice(0, 10) ?? "",
            vitals,
            rows: prescription.items.map((item) => {
              // A stored quantity that differs from the sum was typed by hand.
              const worked = computeQuantity(item).quantity;
              const stored = item.quantity === null ? null : Number(item.quantity);
              return {
                key: item.id,
                drugId: item.drugId,
                genericName: item.genericName,
                strength: item.strength,
                form: item.form,
                dose: item.dose,
                frequency: item.frequency,
                days: String(item.durationDays),
                timing: item.timing ?? ("" as const),
                instructions: item.instructions ?? "",
                quantity: stored === null || stored === worked ? "" : String(stored),
                doseHint: false,
              };
            }),
          }}
        />
      )}
    </>
  );
}
