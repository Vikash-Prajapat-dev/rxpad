"use client";

import { useTranslations } from "next-intl";
import type { Warning } from "@/lib/checks";

/** Allergy, duplicate and interaction warnings. They inform; they never block. */
export function WarningList({ warnings }: { warnings: Warning[] }) {
  const t = useTranslations("checks");
  const disclaimer = useTranslations("home");

  return (
    <section aria-live="polite" aria-label={t("title")} className="flex flex-col gap-2">
      {warnings.length > 0 && (
        <ul className="flex flex-col gap-1 rounded-md border-2 border-destructive p-3 text-sm">
          {warnings.map((warning, index) => (
            <li key={index} className={warning.type === "allergy" ? "font-bold text-destructive" : ""}>
              {warning.type === "allergy" &&
                t("allergy", { drug: warning.drug.toUpperCase(), allergy: warning.allergy })}
              {warning.type === "ambiguous" &&
                t("ambiguous", {
                  drug: warning.drug.toUpperCase(),
                  dose: warning.dose,
                  frequency: warning.frequency,
                })}
              {warning.type === "duplicate" && t("duplicate", { drug: warning.drug.toUpperCase() })}
              {warning.type === "interaction" && (
                <>
                  <span className="font-semibold">
                    {t(warning.severity)}: {warning.drugs.map((d) => d.toUpperCase()).join(" + ")}
                  </span>{" "}
                  {warning.message}
                </>
              )}
            </li>
          ))}
        </ul>
      )}
      <p className="text-xs text-muted-foreground">
        {t("limits")} {disclaimer("disclaimer")}
      </p>
    </section>
  );
}
