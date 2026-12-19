import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { ActionForm } from "@/components/action-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, SelectField } from "@/components/ui/field";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { createUser } from "./actions";

export default async function UsersPage() {
  const admin = await requireUser(["ADMIN"]);
  const [t, fields, roles, common] = await Promise.all(
    ["users", "fields", "roles", "common"].map((name) => getTranslations(name)),
  );
  const users = await prisma.user.findMany({
    where: { clinicId: admin.clinicId },
    orderBy: [{ role: "asc" }, { name: "asc" }],
    select: { id: true, name: true, phone: true, role: true, active: true, registrationNo: true },
  });

  return (
    <>
      <h1 className="text-2xl font-semibold">{t("title")}</h1>
      <ul className="divide-y rounded-md border">
        {users.map((user) => (
          <li key={user.id} className="flex flex-wrap items-center justify-between gap-2 p-3">
            <div className={user.active ? "" : "opacity-50"}>
              <p className="font-semibold">{user.name}</p>
              <p className="text-sm text-muted-foreground">
                {[roles(user.role), user.phone, user.registrationNo, user.active ? "" : t("inactive")]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </div>
            <Button asChild variant="outline" size="sm">
              <Link href={`/admin/users/${user.id}`}>{common("edit")}</Link>
            </Button>
          </li>
        ))}
      </ul>
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">{t("add")}</CardTitle>
        </CardHeader>
        <CardContent>
          <ActionForm action={createUser} submitLabel={t("add")} resetOnSuccess>
            <SelectField
              label={fields("role")}
              name="role"
              defaultValue="DOCTOR"
              options={["DOCTOR", "ASSISTANT", "ADMIN"].map((value) => ({ value, label: roles(value) }))}
            />
            <Field label={fields("name")} name="name" required />
            <Field label={fields("phone")} name="phone" inputMode="numeric" autoComplete="off" required />
            <Field label={fields("password")} name="password" type="password" autoComplete="new-password" minLength={8} required />
            <p className="text-sm text-muted-foreground">{t("doctorOnly")}</p>
            <Field label={fields("qualification")} name="qualification" />
            <Field label={fields("registrationNo")} name="registrationNo" />
          </ActionForm>
        </CardContent>
      </Card>
    </>
  );
}
