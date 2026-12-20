import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { favouriteDrugs } from "@/lib/drugs";
import { requireUser } from "@/lib/session";
import { templatesWithItems } from "@/lib/templates";
import { toggleFavourite } from "../drugs/actions";
import { changeTemplateName, deleteTemplate } from "./actions";

export default async function TemplatesPage() {
  const user = await requireUser(["DOCTOR"]);
  const [t, common, drugsText] = await Promise.all(
    ["templates", "common", "drugs"].map((name) => getTranslations(name)),
  );
  const [templates, favourites] = await Promise.all([templatesWithItems(user.id), favouriteDrugs(user.id)]);

  return (
    <>
      <h1 className="text-2xl font-semibold">{t("title")}</h1>
      <p className="text-sm text-muted-foreground">{t("help")}</p>

      {templates.length === 0 && <p className="text-sm">{t("none")}</p>}
      {templates.map((template) => (
        <Card key={template.id}>
          <CardHeader>
            <CardTitle className="text-lg">{template.name}</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <ol className="list-decimal pl-5 text-sm">
              {template.items.map((item, index) => (
                <li key={index}>
                  <span className="font-semibold uppercase">{item.genericName}</span> {item.strength} · {item.dose} ·{" "}
                  {item.frequency} · {item.durationDays}
                </li>
              ))}
            </ol>
            <div className="flex flex-wrap items-end gap-2">
              <form action={changeTemplateName} className="flex items-end gap-2">
                <input type="hidden" name="id" value={template.id} />
                <Field label={t("name")} name="name" defaultValue={template.name} maxLength={80} required />
                <Button type="submit" variant="outline">
                  {t("rename")}
                </Button>
              </form>
              <details>
                <summary className="cursor-pointer text-sm font-medium">{t("delete")}</summary>
                <form action={deleteTemplate} className="mt-1">
                  <input type="hidden" name="id" value={template.id} />
                  <Button type="submit" variant="outline" size="sm">
                    {t("confirmDelete", { name: template.name })}
                  </Button>
                </form>
              </details>
            </div>
          </CardContent>
        </Card>
      ))}

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">{drugsText("favourites")}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <ul className="flex flex-wrap gap-2">
            {favourites.map((drug) => (
              <li key={drug.id}>
                <form action={toggleFavourite}>
                  <input type="hidden" name="drugId" value={drug.id} />
                  <Button type="submit" variant="outline" size="sm" title={drugsText("unfavourite")}>
                    <span className="uppercase">{drug.genericName}</span> {drug.strength} ✕
                  </Button>
                </form>
              </li>
            ))}
          </ul>
          <Link href="/drugs" className="text-sm underline">
            {common("edit")}: {drugsText("title")}
          </Link>
        </CardContent>
      </Card>
    </>
  );
}
