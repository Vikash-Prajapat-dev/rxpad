import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { missingDoctorFields } from "@/lib/schemas";
import { requireUser } from "@/lib/session";

export default async function DashboardPage() {
  const user = await requireUser();
  const t = await getTranslations("dashboard");
  const roles = await getTranslations("roles");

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
      <p className="text-sm text-muted-foreground">{t("comingSoon")}</p>
    </>
  );
}
