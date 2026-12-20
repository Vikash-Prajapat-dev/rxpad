import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { Button } from "@/components/ui/button";
import { SelectField } from "@/components/ui/field";
import { audit } from "@/lib/audit";
import { CLINIC_TIME_ZONE } from "@/lib/dates";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/session";

const PAGE = 50;

export default async function AuditPage({
  searchParams,
}: {
  searchParams: Promise<{ action?: string; page?: string }>;
}) {
  const user = await requireUser(["ADMIN"]);
  const { action = "", page: wanted } = await searchParams;
  const page = Math.max(1, Math.floor(Number(wanted)) || 1);
  const t = await getTranslations("audit");
  const names = await getTranslations("auditActions");
  const actionName = (code: string) => {
    const key = code.replace(".", "_");
    return names.has(key) ? names(key) : code;
  };

  // Failed sign-ins and the nightly job have no user.
  const mine = { OR: [{ actorUserId: null }, { actor: { clinicId: user.clinicId } }] };
  const where = { ...mine, ...(action && { action }) };
  const [entries, total, actions] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      orderBy: { at: "desc" },
      skip: (page - 1) * PAGE,
      take: PAGE,
      include: { actor: { select: { name: true } } },
    }),
    prisma.auditLog.count({ where }),
    prisma.auditLog.findMany({ where: mine, distinct: ["action"], select: { action: true }, orderBy: { action: "asc" } }),
  ]);
  await audit(user.id, "audit.view", "audit");
  const when = new Intl.DateTimeFormat(`${await getLocale()}-IN`, { dateStyle: "medium", timeStyle: "medium", timeZone: CLINIC_TIME_ZONE });
  const link = (to: number) => `/admin/audit?action=${encodeURIComponent(action)}&page=${to}`;

  return (
    <>
      <h1 className="text-2xl font-semibold">{t("title")}</h1>
      <p className="text-sm text-muted-foreground">{t("help")}</p>
      <form method="get" className="flex items-end gap-2">
        <SelectField
          label={t("action")}
          name="action"
          defaultValue={action}
          options={[{ value: "", label: t("all") }, ...actions.map((a) => ({ value: a.action, label: actionName(a.action) }))]}
        />
        <Button type="submit">{t("show")}</Button>
      </form>

      <div className="overflow-x-auto rounded-md border">
        <table className="w-full text-left text-sm">
          <thead className="bg-muted">
            <tr>
              {["when", "who", "action", "record", "ip", "details"].map((key) => (
                <th key={key} className="p-2">
                  {t(key)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {entries.map((entry) => (
              <tr key={entry.id} className="border-t align-top">
                <td className="whitespace-nowrap p-2">{when.format(entry.at)}</td>
                <td className="p-2">{entry.actor?.name ?? "—"}</td>
                <td className="p-2">{actionName(entry.action)}</td>
                <td className="p-2 font-mono text-xs">{[entry.entity, entry.entityId].filter(Boolean).join(" ")}</td>
                <td className="p-2">{entry.ip}</td>
                <td className="p-2 font-mono text-xs">{entry.meta ? JSON.stringify(entry.meta) : ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="flex items-center gap-4 text-sm">
        {page > 1 && (
          <Link href={link(page - 1)} className="underline">
            {t("newer")}
          </Link>
        )}
        <span>{t("page", { page, pages: Math.max(1, Math.ceil(total / PAGE)) })}</span>
        {page * PAGE < total && (
          <Link href={link(page + 1)} className="underline">
            {t("older")}
          </Link>
        )}
      </p>
    </>
  );
}
