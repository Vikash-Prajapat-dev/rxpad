import { getTranslations } from "next-intl/server";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { setLocale } from "@/i18n/actions";

export default async function HomePage() {
  const t = await getTranslations("home");

  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center gap-4 p-4">
      <form action={setLocale} className="flex justify-end gap-2">
        <Button type="submit" name="locale" value="en" variant="outline" size="sm">
          English
        </Button>
        <Button type="submit" name="locale" value="hi" variant="outline" size="sm">
          हिन्दी
        </Button>
      </form>
      <Card>
        <CardHeader>
          <CardTitle className="text-3xl text-primary">{t("title")}</CardTitle>
          <p className="text-lg">{t("tagline")}</p>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <p className="text-muted-foreground">{t("status")}</p>
          <Button asChild className="self-start">
            <a href="/api/health">{t("health")}</a>
          </Button>
          <p className="text-sm text-muted-foreground">{t("disclaimer")}</p>
        </CardContent>
      </Card>
    </main>
  );
}
