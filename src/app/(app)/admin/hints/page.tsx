import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { ActionForm } from "@/components/action-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, SelectField, TextAreaField } from "@/components/ui/field";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { deleteHint, saveHint } from "./actions";

export default async function HintsPage({ searchParams }: { searchParams: Promise<{ edit?: string }> }) {
  await requireUser(["ADMIN"]);
  const { edit } = await searchParams;
  const [t, fields, checks, common, home] = await Promise.all(
    ["hints", "fields", "checks", "common", "home"].map((name) => getTranslations(name)),
  );
  const [hints, drugs] = await Promise.all([
    prisma.interactionHint.findMany({ orderBy: [{ drugAGeneric: "asc" }, { drugBGeneric: "asc" }] }),
    prisma.drug.findMany({ distinct: ["genericName"], select: { genericName: true }, orderBy: { genericName: "asc" } }),
  ]);
  const editing = hints.find((hint) => hint.id === edit);

  return (
    <>
      <h1 className="text-2xl font-semibold">{t("title")}</h1>
      <p className="rounded-md border p-3 text-sm">{home("disclaimer")}</p>

      <Card id="hint-form">
        <CardHeader>
          <CardTitle className="text-lg">{editing ? t("edit") : t("add")}</CardTitle>
        </CardHeader>
        <CardContent>
          <ActionForm key={editing?.id ?? "new"} action={saveHint} submitLabel={common("save")} resetOnSuccess={!editing}>
            <input type="hidden" name="id" value={editing?.id ?? ""} />
            <Field label={fields("drugAGeneric")} name="drugAGeneric" list="generics" defaultValue={editing?.drugAGeneric} required />
            <Field label={fields("drugBGeneric")} name="drugBGeneric" list="generics" defaultValue={editing?.drugBGeneric} required />
            <datalist id="generics">
              {drugs.map((drug) => (
                <option key={drug.genericName} value={drug.genericName} />
              ))}
            </datalist>
            <SelectField
              label={fields("severity")}
              name="severity"
              defaultValue={editing?.severity ?? "CAUTION"}
              options={["CAUTION", "INFO"].map((value) => ({ value, label: checks(value) }))}
            />
            <TextAreaField label={fields("message")} name="message" defaultValue={editing?.message} maxLength={300} required />
          </ActionForm>
          {editing && (
            <Link href="/admin/hints" className="mt-3 inline-block text-sm underline">
              {common("cancel")}
            </Link>
          )}
        </CardContent>
      </Card>

      <ul className="divide-y rounded-md border">
        {hints.length === 0 && <li className="p-3 text-sm">{t("none")}</li>}
        {hints.map((hint) => (
          <li key={hint.id} className="flex flex-wrap items-center justify-between gap-2 p-3">
            <div className="min-w-0 flex-1">
              <p className="font-semibold uppercase">
                {hint.drugAGeneric} + {hint.drugBGeneric}
              </p>
              <p className="text-sm text-muted-foreground">
                {checks(hint.severity)} · {hint.message}
              </p>
            </div>
            <Button asChild variant="outline" size="sm">
              <Link href={`/admin/hints?edit=${hint.id}#hint-form`}>{common("edit")}</Link>
            </Button>
            <details>
              <summary className="cursor-pointer text-sm">{t("delete")}</summary>
              <form action={deleteHint} className="mt-1">
                <input type="hidden" name="id" value={hint.id} />
                <Button type="submit" variant="outline" size="sm">
                  {t("confirmDelete")}
                </Button>
              </form>
            </details>
          </li>
        ))}
      </ul>
    </>
  );
}
