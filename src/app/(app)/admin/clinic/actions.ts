"use server";

import { audit } from "@/lib/audit";
import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { FormError, formText, runAction, type ActionState } from "@/lib/action";
import { prisma } from "@/lib/db";
import { toImageDataUrl } from "@/lib/image";
import { clinicSchema } from "@/lib/schemas";
import { assertNotDemo } from "@/lib/api";
import { requireUser } from "@/lib/session";

export async function saveClinic(_state: ActionState, formData: FormData) {
  const user = await requireUser(["ADMIN"]);
  return runAction(async () => {
    assertNotDemo();
    const { paperSize, printLanguage, ...data } = clinicSchema.parse(
      Object.fromEntries(
        ["name", "address", "phone", "footer", "paperSize", "printLanguage"].map((name) => [
          name,
          formText(formData, name),
        ]),
      ),
    );

    let letterheadUrl: string | null | undefined;
    const file = formData.get("letterhead");
    if (file instanceof File && file.size > 0) {
      letterheadUrl = toImageDataUrl(new Uint8Array(await file.arrayBuffer()));
      if (!letterheadUrl) throw new FormError("image");
    } else if (formData.get("removeLetterhead")) letterheadUrl = null;

    await prisma.clinic.update({
      where: { id: user.clinicId },
      data: { ...data, letterheadUrl, settings: { paperSize, printLanguage } },
    });
    await audit(user.id, "clinic.update", "clinic", user.clinicId);
    revalidatePath("/admin/clinic");
    return (await getTranslations("common"))("saved");
  });
}
