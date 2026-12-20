import { audit } from "@/lib/audit";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { Editor } from "@/components/prescription/editor";
import { LockedActions } from "@/components/prescription/locked-actions";
import { PatientSummary } from "@/components/prescription/patient-summary";
import { Preview } from "@/components/prescription/preview";
import { toRow, type Draft } from "@/components/prescription/types";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/dates";
import { prisma } from "@/lib/db";
import { findPatient } from "@/lib/patients";
import { findPrescription, type Snapshot } from "@/lib/prescriptions";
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
  const patient = await findPatient(user.clinicId, prescription.patientId, { includeAnonymised: true });
  await audit(user.id, "prescription.view", "prescription", prescription.id);
  const t = await getTranslations("rx");
  const number = `${prescription.year}/${prescription.number}`;
  const initial: Draft = {
    doctorId: prescription.doctorId,
    complaints: prescription.complaints ?? "",
    diagnosis: prescription.diagnosis ?? "",
    advice: prescription.advice ?? "",
    followUpDate: prescription.followUpDate?.toISOString().slice(0, 10) ?? "",
    vitals: (prescription.vitals ?? {}) as Record<string, string>,
    rows: prescription.items.map((item) => toRow(item, item.id)),
  };
  const back = (
    <Link href={`/patients/${patient.id}`} className="-mb-4 text-sm underline">
      ← {t("editTitle", { number })}
      {prescription.version > 1 && ` · ${t("version", { version: prescription.version })}`}
    </Link>
  );
  const previous = prescription.parentId && (
    <Link href={`/prescriptions/${prescription.parentId}`} className="text-sm underline">
      {t("previousVersion")}
    </Link>
  );

  if (prescription.status === "DRAFT") {
    const { doctors, ...context } = await editorContext(user, patient, prescription.createdAt);
    return (
      <>
        {back}
        <PatientSummary patient={patient} />
        {previous}
        <Editor
          {...context}
          // Another prescription starts the form afresh.
          key={prescription.id}
          prescription={{
            id: prescription.id,
            version: prescription.version,
            updatedAt: prescription.updatedAt.toISOString(),
          }}
          patientId={patient.id}
          // Keep the named doctor listed even if since deactivated.
          doctors={doctors.filter((d) => d.active || d.id === prescription.doctorId)}
          chooseDoctor={user.role !== "DOCTOR"}
          justSaved={(await searchParams).saved === "1"}
          initial={initial}
        />
      </>
    );
  }

  // Locked: show what was issued, from the copy kept at that moment.
  const snapshot =
    (prescription.snapshot as unknown as Snapshot | null) ??
    ({
      patient,
      // Only these fields: this object is sent to the browser.
      doctor: await prisma.user.findUniqueOrThrow({
        where: { id: prescription.doctorId },
        select: { name: true, qualification: true, registrationNo: true },
      }),
      clinic: await prisma.clinic.findUniqueOrThrow({ where: { id: user.clinicId } }),
    } satisfies Snapshot);
  const issuedAt = prescription.printedAt ?? prescription.createdAt;
  const replaced = prescription.status === "REVISED";

  return (
    <>
      {back}
      <PatientSummary patient={patient} />
      <p className="rounded-md border p-3 text-sm">
        {replaced ? t("replaced") : t("readOnly", { date: formatDate(issuedAt, await getLocale()) })}
      </p>
      {previous}
      <Button asChild variant="outline" className="self-start">
        <Link href={`/prescriptions/${prescription.id}/print`}>{t("print")}</Link>
      </Button>
      <LockedActions
        id={prescription.id}
        canRevise={user.role === "DOCTOR" && !replaced}
        revision={prescription.revision}
      />
      <Preview
        mark={replaced ? "replaced" : prescription.version > 1 ? "revised" : "issued"}
        draft={initial}
        header={{
          clinicName: snapshot.clinic.name,
          clinicAddress: snapshot.clinic.address,
          date: formatDate(issuedAt, await getLocale()),
          patient: snapshot.patient.name,
          doctor: snapshot.doctor,
        }}
      />
    </>
  );
}
