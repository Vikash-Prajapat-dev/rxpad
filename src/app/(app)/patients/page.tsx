import { audit } from "@/lib/audit";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { ActionForm } from "@/components/action-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { searchPatients } from "@/lib/patients";
import { requireUser } from "@/lib/session";
import { registerPatient } from "./actions";
import { PatientFields } from "./patient-fields";

export default async function PatientsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const user = await requireUser();
  const { q = "" } = await searchParams;
  const [t, sexes] = await Promise.all(["patients", "sex"].map((name) => getTranslations(name)));
  const patients = await searchPatients(user.clinicId, q);
  // The search text may be a name or number, so it is not recorded.
  await audit(user.id, "patients.list", "patient", null, { searched: Boolean(q) });

  return (
    <>
      <h1 className="text-2xl font-semibold">{t("title")}</h1>

      <form method="get" className="flex items-end gap-2">
        <div className="flex-1">
          <Field label={t("search")} name="q" type="search" defaultValue={q} autoFocus />
        </div>
        <Button type="submit">{t("searchButton")}</Button>
      </form>

      {!q && patients.length > 0 && <p className="-mb-4 text-sm text-muted-foreground">{t("recent")}</p>}
      <ul className="divide-y rounded-md border">
        {patients.length === 0 && <li className="p-3 text-sm">{t("none")}</li>}
        {patients.map((patient) => (
          <li key={patient.id}>
            <Link href={`/patients/${patient.id}`} className="block p-3 hover:bg-accent">
              <span className="font-semibold">{patient.name}</span>
              <span className="ml-2 text-sm text-muted-foreground">
                {t("years", { age: patient.age })} · {sexes(patient.sex)} · {patient.phone}
              </span>
            </Link>
          </li>
        ))}
      </ul>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">{t("register")}</CardTitle>
        </CardHeader>
        <CardContent>
          <ActionForm action={registerPatient} submitLabel={t("registerButton")}>
            <PatientFields />
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" name="consent" required className="mt-1 size-4" />
              {t("consent")}
            </label>
          </ActionForm>
        </CardContent>
      </Card>
    </>
  );
}
