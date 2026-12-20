import { Prisma } from "@prisma/client";
import { getTranslations } from "next-intl/server";
import { ZodError } from "zod";
import { ApiError } from "@/lib/api";

export type ActionState = { ok?: string; error?: string };

/** An error whose text is a key in the "errors" messages. */
export class FormError extends Error {
  constructor(
    readonly key: string,
    readonly values?: Record<string, string>,
  ) {
    super(key);
  }
}

/** Turns a failed server action into a message in the user's language. */
export async function runAction(work: () => Promise<string>): Promise<ActionState> {
  try {
    return { ok: await work() };
  } catch (error) {
    const t = await getTranslations("errors");
    if (error instanceof FormError) return { error: t(error.key, error.values) };
    if (error instanceof ZodError) {
      const labels = await getTranslations("fields");
      const names = [...new Set(error.issues.map((issue) => String(issue.path[0])))];
      return { error: t("invalid", { fields: names.map((n) => (labels.has(n) ? labels(n) : n)).join(", ") }) };
    }
    if (error instanceof ApiError) {
      if (error.code === "DEMO_LOCKED") return { error: t("demo") };
      // CSV problems name the bad record, which only the server knows.
      return { error: t("failed", { detail: error.message }) };
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { error: t("duplicate") };
    }
    console.error(error);
    return { error: t("generic") };
  }
}

export const formText = (formData: FormData, name: string) => String(formData.get(name) ?? "");
