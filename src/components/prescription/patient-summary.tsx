import { getTranslations } from "next-intl/server";

export async function PatientSummary({
  patient,
}: {
  patient: {
    name: string;
    phone: string;
    age: number;
    sex: string;
    weightKg: number | null;
    allergies: string[];
  };
}) {
  const [t, sexes] = await Promise.all(["patients", "sex"].map((name) => getTranslations(name)));
  return (
    <div className="flex flex-col gap-1">
      <h1 className="text-2xl font-semibold">{patient.name}</h1>
      <p className="text-sm text-muted-foreground">
        {[
          t("years", { age: patient.age }),
          sexes(patient.sex),
          patient.weightKg && t("kg", { weight: patient.weightKg }),
          patient.phone,
        ]
          .filter(Boolean)
          .join(" · ")}
      </p>
      {patient.allergies.length > 0 ? (
        <p className="self-start rounded-md border border-destructive px-2 py-1 text-sm font-semibold text-destructive">
          {t("allergies")}: {patient.allergies.join(", ")}
        </p>
      ) : (
        <p className="text-sm text-muted-foreground">{t("noAllergies")}</p>
      )}
    </div>
  );
}
