import { getTranslations } from "next-intl/server";
import { ActionForm } from "@/components/action-form";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, SelectField, TextAreaField } from "@/components/ui/field";
import { prisma } from "@/lib/db";
import { MAX_IMAGE_BYTES } from "@/lib/image";
import { requireUser } from "@/lib/session";
import { saveClinic } from "./actions";

export default async function ClinicPage() {
  const user = await requireUser(["ADMIN"]);
  const [t, fields, common, errors] = await Promise.all(
    ["clinic", "fields", "common", "errors"].map((name) => getTranslations(name)),
  );
  const clinic = await prisma.clinic.findUniqueOrThrow({ where: { id: user.clinicId } });
  const settings = (clinic.settings ?? {}) as { paperSize?: string; printLanguage?: string };

  return (
    <Card>
      <CardHeader>
        <CardTitle as="h1" className="text-xl">{t("title")}</CardTitle>
      </CardHeader>
      <CardContent>
        <ActionForm
          action={saveClinic}
          submitLabel={common("save")}
          maxFile={{ bytes: MAX_IMAGE_BYTES, message: errors("image") }}
        >
          <Field label={fields("clinicName")} name="name" defaultValue={clinic.name} required />
          <TextAreaField label={fields("address")} name="address" defaultValue={clinic.address} required />
          <Field label={fields("clinicPhone")} name="phone" defaultValue={clinic.phone} required />
          <Field label={fields("footer")} name="footer" defaultValue={clinic.footer ?? ""} />
          <SelectField
            label={fields("paperSize")}
            name="paperSize"
            defaultValue={settings.paperSize ?? "A4"}
            options={[
              { value: "A4", label: "A4" },
              { value: "A5", label: "A5" },
            ]}
          />
          <SelectField
            label={fields("printLanguage")}
            name="printLanguage"
            defaultValue={settings.printLanguage ?? "en"}
            options={[
              { value: "en", label: "English" },
              { value: "hi", label: "हिन्दी" },
            ]}
          />
          <Field label={fields("letterhead")} name="letterhead" type="file" accept="image/png,image/jpeg" />
          <p className="text-sm text-muted-foreground">{common("imageHint")}</p>
          {clinic.letterheadUrl && (
            <div className="flex flex-col gap-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={clinic.letterheadUrl} alt={fields("letterhead")} className="max-h-32 self-start border" />
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="removeLetterhead" /> {common("removeImage")}
              </label>
            </div>
          )}
        </ActionForm>
      </CardContent>
    </Card>
  );
}
