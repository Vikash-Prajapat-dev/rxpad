"use server";

import { audit } from "@/lib/audit";
import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { signOut } from "@/auth";
import { FormError, formText, runAction, type ActionState } from "@/lib/action";
import { prisma } from "@/lib/db";
import { toImageDataUrl } from "@/lib/image";
import { hashPassword, verifyPassword } from "@/lib/password";
import { missingDoctorFields, passwordChangeSchema, profileSchema } from "@/lib/schemas";
import { assertNotDemo } from "@/lib/api";
import { requireUser } from "@/lib/session";

export async function saveProfile(_state: ActionState, formData: FormData) {
  const user = await requireUser();
  return runAction(async () => {
    assertNotDemo();
    const data = profileSchema.parse({
      name: formText(formData, "name"),
      qualification: formText(formData, "qualification"),
      registrationNo: formText(formData, "registrationNo"),
    });
    const missing = missingDoctorFields({ role: user.role, ...data });
    if (missing.length > 0) throw new FormError("doctorFields");

    let signatureUrl: string | null | undefined;
    const file = formData.get("signature");
    if (user.role === "DOCTOR") {
      if (file instanceof File && file.size > 0) {
        signatureUrl = toImageDataUrl(new Uint8Array(await file.arrayBuffer()));
        if (!signatureUrl) throw new FormError("image");
      } else if (formData.get("removeSignature")) signatureUrl = null;
    }

    await prisma.user.update({
      where: { id: user.id },
      data: user.role === "DOCTOR" ? { ...data, signatureUrl } : { name: data.name },
    });
    await audit(user.id, "user.update", "user", user.id);
    revalidatePath("/", "layout");
    return (await getTranslations("common"))("saved");
  });
}

export async function changePassword(_state: ActionState, formData: FormData) {
  const user = await requireUser();
  const result = await runAction(async () => {
    assertNotDemo();
    const { currentPassword, newPassword } = passwordChangeSchema.parse({
      currentPassword: formText(formData, "currentPassword"),
      newPassword: formText(formData, "newPassword"),
    });
    const stored = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    if (!(await verifyPassword(currentPassword, stored.passwordHash))) {
      throw new FormError("wrongPassword");
    }
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: await hashPassword(newPassword) },
    });
    await audit(user.id, "user.password_change", "user", user.id);
    return "";
  });
  // Every session of this user is now invalid, this one included.
  if (!result.error) await signOut({ redirectTo: "/login?changed=1" });
  return result;
}
