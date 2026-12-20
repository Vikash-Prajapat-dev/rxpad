import { getLocale, getTranslations } from "next-intl/server";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { ApiError } from "@/lib/api";
import { audit } from "@/lib/audit";
import { formatDate } from "@/lib/dates";
import { parseRange, reportSummary } from "@/lib/reports";
import { requireUser } from "@/lib/session";

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  const user = await requireUser(["ADMIN", "DOCTOR"]);
  const query = await searchParams;
  const [t, locale] = await Promise.all([getTranslations("reports"), getLocale()]);

  let range;
  let badRange = false;
  try {
    range = parseRange(query.from, query.to);
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    badRange = true;
    range = parseRange();
  }
  const report = await reportSummary(user, range.from, range.to);
  await audit(user.id, "reports.view", "report", null, { from: range.from, to: range.to });

  const table = (title: string, head: [string, string], rows: [string, number][]) => (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("none")}</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left">
                <th className="py-1">{head[0]}</th>
                <th className="py-1 text-right">{head[1]}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(([name, count]) => (
                <tr key={name} className="border-b last:border-0">
                  <td className="py-1">{name}</td>
                  <td className="py-1 text-right">{count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </CardContent>
    </Card>
  );

  return (
    <>
      <h1 className="text-2xl font-semibold">{t("title")}</h1>
      <p className="text-sm text-muted-foreground">{user.role === "DOCTOR" ? t("own") : t("clinic")}</p>

      <form method="get" className="flex flex-wrap items-end gap-2">
        <Field label={t("from")} name="from" type="date" defaultValue={range.from} />
        <Field label={t("to")} name="to" type="date" defaultValue={range.to} />
        <Button type="submit">{t("show")}</Button>
        <Button asChild variant="outline">
          <a href={`/api/export/prescriptions.csv?from=${range.from}&to=${range.to}`} download>
            {t("csv")}
          </a>
        </Button>
      </form>
      {badRange && (
        <p role="alert" className="text-sm text-destructive">
          {t("badRange")}
        </p>
      )}

      <p className="text-lg">
        {t("total")}: <strong>{report.total}</strong>
      </p>
      {table(t("entries"), [t("kind"), t("count")], [
        [t("generic"), report.entries.generic],
        [t("brand"), report.entries.brand],
        [t("unlisted"), report.entries.unlisted],
      ])}
      {table(
        t("topDrugs"),
        [t("medicine"), t("count")],
        report.topDrugs.map((d) => [d.name.toUpperCase(), d.count]),
      )}
      {table(
        t("perDay"),
        [t("day"), t("count")],
        report.perDay.map((d) => [formatDate(new Date(`${d.day}T12:00:00+05:30`), locale), d.count]),
      )}
    </>
  );
}
