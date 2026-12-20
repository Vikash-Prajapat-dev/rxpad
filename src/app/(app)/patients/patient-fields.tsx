import { getTranslations } from "next-intl/server";
import { Field, SelectField } from "@/components/ui/field";

interface Values {
  name: string;
  phone: string;
  age: number;
  sex: string;
  weightKg: number | null;
  allergies: string[];
}

export async function PatientFields({ values }: { values?: Partial<Values> }) {
  const [t, fields, sexes] = await Promise.all(
    ["patients", "fields", "sex"].map((name) => getTranslations(name)),
  );
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label={fields("name")} name="name" defaultValue={values?.name} required maxLength={80} />
      <Field
        label={fields("phone")}
        name="phone"
        type="tel"
        inputMode="numeric"
        pattern="\d{10}"
        defaultValue={values?.phone}
        required
      />
      <Field label={fields("age")} name="age" type="number" min={0} max={130} defaultValue={values?.age} required />
      <SelectField
        label={fields("sex")}
        name="sex"
        required
        defaultValue={values?.sex ?? ""}
        options={[{ value: "", label: "—" }, ...["MALE", "FEMALE", "OTHER"].map((v) => ({ value: v, label: sexes(v) }))]}
      />
      <Field
        label={fields("weightKg")}
        name="weightKg"
        type="number"
        min={0.5}
        max={400}
        step="0.01"
        defaultValue={values?.weightKg ?? ""}
      />
      <Field
        label={`${fields("allergies")} (${t("allergiesHelp")})`}
        name="allergies"
        defaultValue={values?.allergies?.join("; ")}
      />
    </div>
  );
}
