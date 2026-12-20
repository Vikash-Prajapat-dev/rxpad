import Link from "next/link";
import { getTranslations } from "next-intl/server";

export default async function NotFound() {
  const t = await getTranslations("errorPage");
  return (
    <main className="mx-auto flex max-w-md flex-col gap-3 p-8">
      <h1 className="text-2xl font-semibold text-primary">{t("notFoundTitle")}</h1>
      <p>{t("notFound")}</p>
      <Link href="/" className="underline">
        {t("home")}
      </Link>
    </main>
  );
}
