"use server";

import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { formText, runAction, type ActionState } from "@/lib/action";
import { prisma } from "@/lib/db";
import { hintSchema } from "@/lib/schemas";
import { requireUser } from "@/lib/session";

export async function saveHint(_state: ActionState, formData: FormData) {
  await requireUser(["ADMIN"]);
  return runAction(async () => {
    const id = formText(formData, "id");
    const data = hintSchema.parse(
      Object.fromEntries(
        ["drugAGeneric", "drugBGeneric", "severity", "message"].map((name) => [name, formText(formData, name)]),
      ),
    );
    if (id) await prisma.interactionHint.update({ where: { id }, data });
    else await prisma.interactionHint.create({ data });
    revalidatePath("/admin/hints");
    return (await getTranslations("common"))("saved");
  });
}

export async function deleteHint(formData: FormData) {
  await requireUser(["ADMIN"]);
  await prisma.interactionHint.deleteMany({ where: { id: formText(formData, "id") } });
  revalidatePath("/admin/hints");
}
