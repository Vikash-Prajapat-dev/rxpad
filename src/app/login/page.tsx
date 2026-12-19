import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ActionForm } from "@/components/action-form";
import { LanguageToggle } from "@/components/language-toggle";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { getCurrentUser } from "@/lib/session";
import { login } from "./actions";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ changed?: string }>;
}) {
  if (await getCurrentUser()) redirect("/dashboard");
  const t = await getTranslations("login");
  const { changed } = await searchParams;

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-4 p-4">
      <div className="flex justify-end">
        <LanguageToggle />
      </div>
      <Card>
        <CardHeader>
          <CardTitle className="text-2xl text-primary">{t("title")}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {changed && <p className="text-sm text-primary">{t("passwordChanged")}</p>}
          <ActionForm action={login} submitLabel={t("submit")}>
            <Field label={t("phone")} name="phone" inputMode="numeric" autoComplete="username" required />
            <Field label={t("password")} name="password" type="password" autoComplete="current-password" required />
          </ActionForm>
        </CardContent>
      </Card>
    </main>
  );
}
