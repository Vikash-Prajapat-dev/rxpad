"use server";

import { audit } from "@/lib/audit";
import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { FormError, formText, runAction, type ActionState } from "@/lib/action";
import { prisma } from "@/lib/db";
import { addFavourite, importDrugCsv, MAX_CSV_BYTES, removeFavourite } from "@/lib/drugs";
import { drugSchema, splitBrands } from "@/lib/schemas";
import { assertNotDemo } from "@/lib/api";
import { isDemo } from "@/lib/demo";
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
  const user = await requireUser(["ADMIN"]);
  if (isDemo()) return;
  const id = formText(formData, "drugId");
  const active = formData.get("active") === "true";
  await prisma.drug.update({ where: { id }, data: { active } });
  await audit(user.id, "drug.update", "drug", id, { active });
  revalidatePath("/drugs");
}

export async function saveDrug(_state: ActionState, formData: FormData) {
  const user = await requireUser(["ADMIN"]);
  return runAction(async () => {
    assertNotDemo();
    const id = formText(formData, "id");
    const { active: _unchanged, ...data } = drugSchema.parse({
      genericName: formText(formData, "genericName"),
      strength: formText(formData, "strength"),
      form: formText(formData, "form"),
      brands: splitBrands(formText(formData, "brands")),
      defaultDose: formText(formData, "defaultDose"),
      notes: formText(formData, "notes"),
    });
    const drug = id ? await prisma.drug.update({ where: { id }, data }) : await prisma.drug.create({ data });
    await audit(user.id, id ? "drug.update" : "drug.create", "drug", drug.id);
    revalidatePath("/drugs");
    return (await getTranslations("common"))("saved");
  });
}

export async function importDrugs(_state: ActionState, formData: FormData) {
  const user = await requireUser(["ADMIN"]);
  return runAction(async () => {
    assertNotDemo();
    const file = formData.get("file");
    if (!(file instanceof File) || file.size === 0) throw new FormError("noFile");
    if (file.size > MAX_CSV_BYTES) throw new FormError("csvTooBig");
    const result = await importDrugCsv(await file.text());
    await audit(user.id, "drug.import", "drug", null, result);
    revalidatePath("/drugs");
    return (await getTranslations("drugs"))("imported", result);
  });
}
