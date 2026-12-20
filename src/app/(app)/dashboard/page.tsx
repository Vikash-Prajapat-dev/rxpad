import { audit } from "@/lib/audit";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { PrescriptionList } from "@/components/prescription/prescription-list";
import { Button } from "@/components/ui/button";
import { listPrescriptions } from "@/lib/prescriptions";
import { missingDoctorFields } from "@/lib/schemas";
import { requireUser } from "@/lib/session";

export default async function DashboardPage() {
  const user = await requireUser();
  const t = await getTranslations("dashboard");
  const roles = await getTranslations("roles");
  // A doctor sees their own drafts, an assistant every draft in the clinic.
  const drafts =
    user.role === "ADMIN"
      ? null
      : await listPrescriptions({
          clinicId: user.clinicId,
          status: "DRAFT",
          doctorId: user.role === "DOCTOR" ? user.id : undefined,
        });

  if (drafts?.length) await audit(user.id, "patients.list", "patient", null, { drafts: drafts.length });

  return (
    <>
      <h1 className="text-2xl font-semibold">{t("welcome", { name: user.name })}</h1>
      <p className="text-muted-foreground">{t("signedInAs", { role: roles(user.role) })}</p>
      {missingDoctorFields(user).length > 0 && (
        <p className="rounded-md border border-destructive p-3 text-sm">
          {t("completeProfile")}{" "}
          <Link href="/profile" className="font-medium underline">
            {t("openProfile")}
          </Link>
        </p>
      )}
      <Button asChild className="self-start">
        <Link href="/patients">{t("findPatient")}</Link>
      </Button>
      {drafts && (
        <section className="flex flex-col gap-2">
          <h2 className="text-lg font-semibold">{t("drafts")}</h2>
          <PrescriptionList prescriptions={drafts} locale={await getLocale()} empty={t("noDrafts")} showPatient />
        </section>
      )}
    </>
  );
}
