import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ActionForm } from "@/components/action-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { resetPassword, setUserActive, updateUser } from "../actions";

export default async function EditUserPage({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requireUser(["ADMIN"]);
  const { id } = await params;
  const user = await prisma.user.findFirst({ where: { id, clinicId: admin.clinicId } });
  if (!user) notFound();
  const [t, fields, roles, common] = await Promise.all(
    ["users", "fields", "roles", "common"].map((name) => getTranslations(name)),
  );

  return (
    <>
      <Link href="/admin/users" className="text-sm underline">
        {t("back")}
      </Link>
      <Card>
        <CardHeader>
          <CardTitle as="h1" className="text-xl">{user.name}</CardTitle>
          <p className="text-sm text-muted-foreground">
            {roles(user.role)} · {user.phone}
          </p>
        </CardHeader>
        <CardContent>
          <ActionForm action={updateUser} submitLabel={common("save")}>
            <input type="hidden" name="id" value={user.id} />
            <Field label={fields("name")} name="name" defaultValue={user.name} required />
            {user.role === "DOCTOR" && (
              <>
                <Field label={fields("qualification")} name="qualification" defaultValue={user.qualification ?? ""} required />
                <Field label={fields("registrationNo")} name="registrationNo" defaultValue={user.registrationNo ?? ""} required />
              </>
            )}
          </ActionForm>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">{t("resetPassword")}</CardTitle>
        </CardHeader>
        <CardContent>
          <ActionForm action={resetPassword} submitLabel={t("resetPassword")} resetOnSuccess>
            <input type="hidden" name="id" value={user.id} />
            <Field label={fields("newPassword")} name="newPassword" type="password" autoComplete="new-password" minLength={8} required />
          </ActionForm>
        </CardContent>
      </Card>
      {user.id !== admin.id && (
        <form action={setUserActive}>
          <input type="hidden" name="id" value={user.id} />
          <input type="hidden" name="active" value={String(!user.active)} />
          <Button type="submit" variant="outline">
            {user.active ? common("deactivate") : common("activate")}
          </Button>
        </form>
      )}
    </>
  );
}
