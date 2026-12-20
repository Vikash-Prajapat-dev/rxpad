"use server";

import { audit } from "@/lib/audit";
import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { FormError, formText, runAction, type ActionState } from "@/lib/action";
import { prisma } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import { loginLimiter } from "@/lib/rate-limit";
import { missingDoctorFields, passwordResetSchema, profileSchema, userSchema } from "@/lib/schemas";
import { assertNotDemo } from "@/lib/api";
import { isDemo } from "@/lib/demo";
import { requireUser } from "@/lib/session";

/** Admins may only touch users of their own clinic. */
async function findOwnClinicUser(clinicId: string, id: string) {
  const target = await prisma.user.findFirst({ where: { id, clinicId } });
  if (!target) throw new FormError("generic");
  return target;
}

const profileFrom = (formData: FormData) => ({
  name: formText(formData, "name"),
  qualification: formText(formData, "qualification"),
  registrationNo: formText(formData, "registrationNo"),
});

const saved = async () => (await getTranslations("common"))("saved");

export async function createUser(_state: ActionState, formData: FormData) {
  const admin = await requireUser(["ADMIN"]);
  return runAction(async () => {
    assertNotDemo();
    const { password, ...data } = userSchema.parse({
      ...profileFrom(formData),
      phone: formText(formData, "phone"),
      role: formText(formData, "role"),
      password: formText(formData, "password"),
    });
    if (missingDoctorFields(data).length > 0) throw new FormError("doctorFields");
    const user = await prisma.user.create({
      data: { ...data, clinicId: admin.clinicId, passwordHash: await hashPassword(password) },
    });
    await audit(admin.id, "user.create", "user", user.id, { role: data.role });
    revalidatePath("/admin/users");
    return saved();
  });
}

export async function updateUser(_state: ActionState, formData: FormData) {
  const admin = await requireUser(["ADMIN"]);
  return runAction(async () => {
    assertNotDemo();
    const target = await findOwnClinicUser(admin.clinicId, formText(formData, "id"));
    const data = profileSchema.parse(profileFrom(formData));
    if (missingDoctorFields({ role: target.role, ...data }).length > 0) {
      throw new FormError("doctorFields");
    }
    await prisma.user.update({ where: { id: target.id }, data });
    await audit(admin.id, "user.update", "user", target.id);
    revalidatePath("/admin/users", "layout");
    return saved();
  });
}

export async function resetPassword(_state: ActionState, formData: FormData) {
  const admin = await requireUser(["ADMIN"]);
  return runAction(async () => {
    assertNotDemo();
    const target = await findOwnClinicUser(admin.clinicId, formText(formData, "id"));
    const { newPassword } = passwordResetSchema.parse({ newPassword: formText(formData, "newPassword") });
    await prisma.user.update({
      where: { id: target.id },
      data: { passwordHash: await hashPassword(newPassword) },
    });
    loginLimiter.reset(target.phone);
    await audit(admin.id, "user.password_reset", "user", target.id);
    return saved();
  });
}

export async function setUserActive(formData: FormData) {
  const admin = await requireUser(["ADMIN"]);
  const id = formText(formData, "id");
  // Not on yourself, so a clinic can never lose its last admin.
  if (id === admin.id || isDemo()) return;
  await prisma.user.updateMany({
    where: { id, clinicId: admin.clinicId },
    data: { active: formData.get("active") === "true" },
  });
  await audit(admin.id, "user.update", "user", id, { active: formData.get("active") === "true" });
  revalidatePath("/admin/users", "layout");
}
