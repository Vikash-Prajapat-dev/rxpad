import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { ActionForm } from "@/components/action-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, SelectField } from "@/components/ui/field";
import { prisma } from "@/lib/db";
import { listTemplates, MAX_CSV_BYTES, searchDrugs } from "@/lib/drugs";
import { requireUser } from "@/lib/session";
import { importDrugs, saveDrug, setDrugActive, toggleFavourite } from "./actions";

const FORMS = ["TABLET", "CAPSULE", "SYRUP", "INJECTION", "DROPS", "OINTMENT"];
const LIMIT = 50;

export default async function DrugsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; edit?: string }>;
}) {
  const user = await requireUser();
  const isAdmin = user.role === "ADMIN";
  const isDoctor = user.role === "DOCTOR";
  const { q = "", edit } = await searchParams;

  const [t, fields, forms, common, errors] = await Promise.all(
    ["drugs", "fields", "forms", "common", "errors"].map((name) => getTranslations(name)),
  );
  const drugs = await searchDrugs(q, { includeInactive: isAdmin, limit: LIMIT });
  const favourites = isDoctor ? await listTemplates(user.id, "FAVOURITE") : [];
  const favouriteDrugIds = new Set(favourites.map((f) => f.id.split(":")[2]));
  const editing = isAdmin && edit ? await prisma.drug.findUnique({ where: { id: edit } }) : null;

  return (
    <>
      <h1 className="text-2xl font-semibold">{t("title")}</h1>

      {isDoctor && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">{t("favourites")}</CardTitle>
          </CardHeader>
          <CardContent>
            {favourites.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("noFavourites")}</p>
            ) : (
              <ul className="flex flex-wrap gap-2">
                {favourites.map((favourite) => (
                  <li key={favourite.id}>
                    <form action={toggleFavourite}>
                      <input type="hidden" name="drugId" value={favourite.id.split(":")[2]} />
                      <Button type="submit" variant="outline" size="sm" title={t("unfavourite")}>
                        <span className="uppercase">{favourite.name}</span> ✕
                      </Button>
                    </form>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      )}

      <form method="get" className="flex items-end gap-2">
        <div className="flex-1">
          <Field label={t("search")} name="q" type="search" defaultValue={q} />
        </div>
        <Button type="submit">{t("searchButton")}</Button>
      </form>

      <ul className="divide-y rounded-md border">
        {drugs.length === 0 && <li className="p-3 text-sm">{t("none")}</li>}
        {drugs.map((drug) => (
          <li key={drug.id} className="flex flex-wrap items-center justify-between gap-2 p-3">
            <div className={drug.active ? "" : "opacity-50"}>
              <p className="font-semibold uppercase">
                {drug.genericName} <span className="normal-case">{drug.strength}</span>
              </p>
              <p className="text-sm text-muted-foreground">
                {[forms(drug.form), drug.brands.join(", "), drug.notes, drug.active ? "" : t("inactive")]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </div>
            <div className="flex gap-2">
              {isDoctor && (
                <form action={toggleFavourite}>
                  <input type="hidden" name="drugId" value={drug.id} />
                  <input type="hidden" name="on" value={String(!favouriteDrugIds.has(drug.id))} />
                  <Button type="submit" variant="ghost" size="sm" aria-pressed={favouriteDrugIds.has(drug.id)}>
                    {favouriteDrugIds.has(drug.id) ? `★ ${t("unfavourite")}` : `☆ ${t("favourite")}`}
                  </Button>
                </form>
              )}
              {isAdmin && (
                <>
                  <Button asChild variant="outline" size="sm">
                    <Link href={`/drugs?q=${encodeURIComponent(q)}&edit=${drug.id}#drug-form`}>{common("edit")}</Link>
                  </Button>
                  <form action={setDrugActive}>
                    <input type="hidden" name="drugId" value={drug.id} />
                    <input type="hidden" name="active" value={String(!drug.active)} />
                    <Button type="submit" variant="ghost" size="sm">
                      {drug.active ? common("deactivate") : common("activate")}
                    </Button>
                  </form>
                </>
              )}
            </div>
          </li>
        ))}
      </ul>
      {drugs.length === LIMIT && <p className="text-sm text-muted-foreground">{t("limited", { limit: LIMIT })}</p>}

      {isAdmin && (
        <>
          <Card id="drug-form">
            <CardHeader>
              <CardTitle className="text-lg">{editing ? t("editDrug") : t("addDrug")}</CardTitle>
            </CardHeader>
            <CardContent>
              {/* The key resets the inputs when another drug is picked. */}
              <ActionForm key={editing?.id ?? "new"} action={saveDrug} submitLabel={common("save")} resetOnSuccess={!editing}>
                <input type="hidden" name="id" value={editing?.id ?? ""} />
                <Field label={fields("genericName")} name="genericName" defaultValue={editing?.genericName} required />
                <Field label={fields("strength")} name="strength" defaultValue={editing?.strength} required />
                <SelectField
                  label={fields("form")}
                  name="form"
                  defaultValue={editing?.form ?? "TABLET"}
                  options={FORMS.map((value) => ({ value, label: forms(value) }))}
                />
                <Field label={fields("brands")} name="brands" defaultValue={editing?.brands.join("; ")} />
                <Field label={fields("defaultDose")} name="defaultDose" defaultValue={editing?.defaultDose ?? ""} />
                <Field label={fields("notes")} name="notes" defaultValue={editing?.notes ?? ""} />
              </ActionForm>
              {editing && (
                <Link href="/drugs" className="mt-3 inline-block text-sm underline">
                  {common("cancel")}
                </Link>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">{t("import")}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="mb-2 text-sm text-muted-foreground">{t("importHelp")}</p>
              <pre className="mb-3 overflow-x-auto rounded-md bg-muted p-2 text-xs">
                {"generic_name,strength,form,brands,default_dose,notes\nparacetamol,500 mg,tablet,Crocin;Calpol,,"}
              </pre>
              <ActionForm
                action={importDrugs}
                submitLabel={t("importButton")}
                resetOnSuccess
                maxFile={{ bytes: MAX_CSV_BYTES, message: errors("csvTooBig") }}
              >
                <Field label={fields("file")} name="file" type="file" accept=".csv,text/csv" required />
              </ActionForm>
            </CardContent>
          </Card>
        </>
      )}
    </>
  );
}
