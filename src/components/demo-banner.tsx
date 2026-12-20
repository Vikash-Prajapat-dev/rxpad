import { getTranslations } from "next-intl/server";

export async function DemoBanner() {
  const t = await getTranslations("demo");
  return (
    <aside className="no-print border-b border-amber-700 bg-amber-100 px-4 py-2 text-center text-sm text-amber-950">
      <strong>{t("banner")}</strong> {t("limits")}
    </aside>
  );
}
