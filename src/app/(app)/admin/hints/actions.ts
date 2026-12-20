"use server";

import { audit } from "@/lib/audit";
import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { formText, runAction, type ActionState } from "@/lib/action";
import { prisma } from "@/lib/db";
import { hintSchema } from "@/lib/schemas";
import { assertNotDemo } from "@/lib/api";
import { isDemo } from "@/lib/demo";
import { requireUser } from "@/lib/session";

export async function saveHint(_state: ActionState, formData: FormData) {
  const user = await requireUser(["ADMIN"]);
  return runAction(async () => {
    assertNotDemo();
    const id = formText(formData, "id");
    const data = hintSchema.parse(
      Object.fromEntries(
        ["drugAGeneric", "drugBGeneric", "severity", "message"].map((name) => [name, formText(formData, name)]),
      ),
    );
    const hint = id
      ? await prisma.interactionHint.update({ where: { id }, data })
      : await prisma.interactionHint.create({ data });
    await audit(user.id, id ? "hint.update" : "hint.create", "hint", hint.id);
    revalidatePath("/admin/hints");
    return (await getTranslations("common"))("saved");
  });
}

export async function deleteHint(formData: FormData) {
  const user = await requireUser(["ADMIN"]);
  const id = formText(formData, "id");
  if (isDemo()) return;
  await prisma.interactionHint.deleteMany({ where: { id } });
  await audit(user.id, "hint.delete", "hint", id);
  revalidatePath("/admin/hints");
}
