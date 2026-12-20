"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  const t = useTranslations("errorPage");
  return (
    <main className="mx-auto flex max-w-md flex-col gap-3 p-8">
      <h1 className="text-2xl font-semibold text-primary">{t("errorTitle")}</h1>
      <p role="alert">{t("error")}</p>
      <Button onClick={reset} className="self-start">
        {t("retry")}
      </Button>
    </main>
  );
}
