"use server";

import { cookies } from "next/headers";
import { LOCALE_COOKIE, toLocale } from "./locales";

// Public on purpose: it only sets the visitor's own language cookie.
export async function setLocale(formData: FormData) {
  (await cookies()).set(LOCALE_COOKIE, toLocale(formData.get("locale")), {
    httpOnly: true,
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 365,
  });
}
