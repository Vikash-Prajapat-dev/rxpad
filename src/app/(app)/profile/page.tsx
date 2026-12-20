import { getTranslations } from "next-intl/server";
import { ActionForm } from "@/components/action-form";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { MAX_IMAGE_BYTES } from "@/lib/image";
import { requireUser } from "@/lib/session";
import { changePassword, saveProfile } from "./actions";

export default async function ProfilePage() {
  const user = await requireUser();
  const t = await getTranslations("profile");
  const fields = await getTranslations("fields");
  const common = await getTranslations("common");
  const errors = await getTranslations("errors");
  const isDoctor = user.role === "DOCTOR";

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle as="h1" className="text-xl">{t("title")}</CardTitle>
        </CardHeader>
        <CardContent>
          <ActionForm
            action={saveProfile}
            submitLabel={common("save")}
            maxFile={{ bytes: MAX_IMAGE_BYTES, message: errors("image") }}
          >
            <Field label={fields("name")} name="name" defaultValue={user.name} required />
            {isDoctor && (
              <>
                <Field label={fields("qualification")} name="qualification" defaultValue={user.qualification ?? ""} required />
                <Field label={fields("registrationNo")} name="registrationNo" defaultValue={user.registrationNo ?? ""} required />
                <Field label={fields("signature")} name="signature" type="file" accept="image/png,image/jpeg" />
                <p className="text-sm text-muted-foreground">{common("imageHint")}</p>
                {user.signatureUrl && (
                  <div className="flex items-center gap-4">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={user.signatureUrl} alt={fields("signature")} className="max-h-20 border" />
                    <label className="flex items-center gap-2 text-sm">
                      <input type="checkbox" name="removeSignature" /> {common("removeImage")}
                    </label>
                  </div>
                )}
              </>
            )}
          </ActionForm>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle className="text-xl">{t("password")}</CardTitle>
        </CardHeader>
        <CardContent>
          <ActionForm action={changePassword} submitLabel={t("changePassword")}>
            <Field label={fields("currentPassword")} name="currentPassword" type="password" autoComplete="current-password" required />
            <Field label={fields("newPassword")} name="newPassword" type="password" autoComplete="new-password" minLength={8} required />
          </ActionForm>
        </CardContent>
      </Card>
    </>
  );
}
