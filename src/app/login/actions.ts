"use server";

import { AuthError } from "next-auth";
import { getTranslations } from "next-intl/server";
import { signIn, signOut } from "@/auth";
import { formText, type ActionState } from "@/lib/action";
import { loginLimiter } from "@/lib/rate-limit";

// Public on purpose: signing in and out.
export async function login(_state: ActionState, formData: FormData): Promise<ActionState> {
  const phone = formText(formData, "phone").trim();
  const t = await getTranslations("errors");
  if (loginLimiter.isBlocked(phone)) return { error: t("tooMany") };
  try {
    await signIn("credentials", {
      phone,
      password: formText(formData, "password"),
      redirectTo: "/dashboard",
    });
  } catch (error) {
    if (!(error instanceof AuthError)) throw error; // the redirect on success
    return { error: t(loginLimiter.isBlocked(phone) ? "tooMany" : "badLogin") };
  }
  return {};
}

export async function logout() {
  await signOut({ redirectTo: "/login" });
}
