"use server";

import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { FormError, formText, runAction, type ActionState } from "@/lib/action";
import { prisma } from "@/lib/db";
import { addFavourite, importDrugCsv, MAX_CSV_BYTES, removeFavourite } from "@/lib/drugs";
import { drugSchema, splitBrands } from "@/lib/schemas";
import { requireUser } from "@/lib/session";

export async function toggleFavourite(formData: FormData) {
  const user = await requireUser(["DOCTOR"]);
  const drugId = formText(formData, "drugId");
  if (formData.get("on") === "true") await addFavourite(user.id, drugId);
  else await removeFavourite(user.id, drugId);
  revalidatePath("/drugs");
  revalidatePath("/templates");
}

export async function setDrugActive(formData: FormData) {
  await requireUser(["ADMIN"]);
  await prisma.drug.update({
    where: { id: formText(formData, "drugId") },
    data: { active: formData.get("active") === "true" },
  });
  revalidatePath("/drugs");
}

export async function saveDrug(_state: ActionState, formData: FormData) {
  await requireUser(["ADMIN"]);
  return runAction(async () => {
    const id = formText(formData, "id");
    const { active: _unchanged, ...data } = drugSchema.parse({
      genericName: formText(formData, "genericName"),
      strength: formText(formData, "strength"),
      form: formText(formData, "form"),
      brands: splitBrands(formText(formData, "brands")),
      defaultDose: formText(formData, "defaultDose"),
      notes: formText(formData, "notes"),
    });
    if (id) await prisma.drug.update({ where: { id }, data });
    else await prisma.drug.create({ data });
    revalidatePath("/drugs");
    return (await getTranslations("common"))("saved");
  });
}

export async function importDrugs(_state: ActionState, formData: FormData) {
  await requireUser(["ADMIN"]);
  return runAction(async () => {
    const file = formData.get("file");
    if (!(file instanceof File) || file.size === 0) throw new FormError("noFile");
    if (file.size > MAX_CSV_BYTES) throw new FormError("csvTooBig");
    const result = await importDrugCsv(await file.text());
    revalidatePath("/drugs");
    return (await getTranslations("drugs"))("imported", result);
  });
}
