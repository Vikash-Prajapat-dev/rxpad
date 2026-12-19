import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { LanguageToggle } from "@/components/language-toggle";

export default async function HomePage() {
  const t = await getTranslations("home");

  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center gap-4 p-4">
      <div className="flex justify-end">
        <LanguageToggle />
      </div>
      <Card>
        <CardHeader>
          <CardTitle className="text-3xl text-primary">{t("title")}</CardTitle>
          <p className="text-lg">{t("tagline")}</p>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <p className="text-muted-foreground">{t("status")}</p>
          <Button asChild className="self-start">
            <Link href="/login">{t("signIn")}</Link>
          </Button>
          <p className="text-sm text-muted-foreground">{t("disclaimer")}</p>
        </CardContent>
      </Card>
    </main>
  );
}
