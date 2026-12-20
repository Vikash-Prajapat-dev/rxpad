"use server";

import { revalidatePath } from "next/cache";
import { formText } from "@/lib/action";
import { removeTemplate, renameTemplate } from "@/lib/drugs";
import { requireUser } from "@/lib/session";

export async function deleteTemplate(formData: FormData) {
  const user = await requireUser(["DOCTOR"]);
  await removeTemplate(user.id, formText(formData, "id"));
  revalidatePath("/templates");
}

export async function changeTemplateName(formData: FormData) {
  const user = await requireUser(["DOCTOR"]);
  const name = formText(formData, "name").trim().slice(0, 80);
  if (name) await renameTemplate(user.id, formText(formData, "id"), name);
  revalidatePath("/templates");
}
