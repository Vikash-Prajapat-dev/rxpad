import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { ActionForm } from "@/components/action-form";
import { PatientSummary } from "@/components/prescription/patient-summary";
import { PrescriptionList } from "@/components/prescription/prescription-list";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ApiError } from "@/lib/api";
import { findPatient } from "@/lib/patients";
import { lastPrescription, listPrescriptions } from "@/lib/prescriptions";
import { requireUser } from "@/lib/session";
import { savePatient } from "../actions";
import { PatientFields } from "../patient-fields";

export default async function PatientPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const patient = await findPatient(user.clinicId, id).catch((error) => {
    if (error instanceof ApiError) notFound();
    throw error;
  });
  const [t, common, locale] = await Promise.all([
    getTranslations("patients"),
    getTranslations("common"),
    getLocale(),
  ]);
  // Diagnoses and medicines are not the admin's business.
  const clinical = user.role !== "ADMIN";
  const prescriptions = clinical ? await listPrescriptions({ clinicId: user.clinicId, patientId: id }) : [];

  const repeatable = clinical && (await lastPrescription(user.clinicId, id)) !== null;

  return (
    <>
      <PatientSummary patient={patient} />

      {clinical && (
        <>
          <div className="flex flex-wrap gap-2">
            <Button asChild>
              <Link href={`/prescriptions/new?patientId=${patient.id}`}>{t("newPrescription")}</Link>
            </Button>
            {repeatable && (
              <Button asChild variant="outline">
                <Link href={`/prescriptions/new?patientId=${patient.id}&repeat=1`}>{t("repeatLast")}</Link>
              </Button>
            )}
          </div>
          <section className="flex flex-col gap-2">
            <h2 className="text-lg font-semibold">{t("prescriptions")}</h2>
            <PrescriptionList prescriptions={prescriptions} locale={locale} empty={t("noPrescriptions")} />
          </section>
        </>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">{t("details")}</CardTitle>
        </CardHeader>
        <CardContent>
          <ActionForm action={savePatient} submitLabel={common("save")}>
            <input type="hidden" name="id" value={patient.id} />
            <PatientFields values={patient} />
          </ActionForm>
        </CardContent>
      </Card>
    </>
  );
}
