import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ActionForm } from "@/components/action-form";
import { LanguageToggle } from "@/components/language-toggle";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { DEMO_ACCOUNTS, DEMO_PASSWORD, isDemo } from "@/lib/demo";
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
  const roles = await getTranslations("roles");

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-4 p-4">
      <div className="flex justify-end">
        <LanguageToggle />
      </div>
      {isDemo() && (
        <Card>
          <CardHeader>
            <CardTitle className="text-xl">{t("demoTitle")}</CardTitle>
            <p className="text-sm">{t("demoHelp", { password: DEMO_PASSWORD })}</p>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            {DEMO_ACCOUNTS.map(({ role, phone }) => (
              <ActionForm key={role} action={login} submitLabel={t("demoAs", { role: roles(role) })}>
                <input type="hidden" name="phone" value={phone} />
                <input type="hidden" name="password" value={DEMO_PASSWORD} />
              </ActionForm>
            ))}
          </CardContent>
        </Card>
      )}
      <Card>
        <CardHeader>
          <CardTitle as="h1" className="text-2xl text-primary">{t("title")}</CardTitle>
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
