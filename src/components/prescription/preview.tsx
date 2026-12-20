"use client";

import { useLocale, useTranslations } from "next-intl";
import { parseFrequency } from "@/lib/frequency";
import { computeQuantity, parseDoseCount } from "@/lib/quantity";
import { VITALS } from "@/lib/schemas";
import { workOut, type Draft, type Row } from "./types";

const SLOTS = {
  3: ["morning", "afternoon", "night"],
  4: ["morning", "afternoon", "evening", "night"],
} as const;

/** A frequency in plain words, or "" if it cannot be read. */
export function useFrequencyWords() {
  const t = useTranslations("frequency");
  return (input: string) => {
    const frequency = parseFrequency(input);
    if (!frequency) return "";
    if (frequency.kind !== "pattern") return t(frequency.value);
    const names = SLOTS[frequency.slots.length as 3 | 4];
    const parts = frequency.value.split("-");
    return names.flatMap((name, i) => (frequency.slots[i] > 0 ? [t(name, { n: parts[i] })] : [])).join(", ");
  };
}

export interface Header {
  clinicName: string;
  clinicAddress: string;
  date: string;
  patient: string;
  doctor?: { name: string; qualification: string | null; registrationNo: string | null };
}

/** How the draft reads. The printed layouts come with printing. */
export function Preview({
  header,
  draft,
  mark,
}: {
  header: Header;
  draft: Draft;
  mark: "draft" | "revisedDraft" | "issued" | "revised" | "replaced";
}) {
  const t = useTranslations("rx");
  const timing = useTranslations("timing");
  const words = useFrequencyWords();
  const units = useTranslations("doseUnit");
  /** A bare "1" gets its unit; a pattern that already says "1" needs no dose. */
  const doseText = (row: Row) => {
    const count = parseDoseCount(row.dose, row.form);
    if (count === null || /[a-z]/i.test(row.dose)) return row.dose;
    if (count === 1 && parseFrequency(row.frequency)?.kind === "pattern") return "";
    return units(row.form as "TABLET" | "CAPSULE", { dose: row.dose.trim() });
  };
  const locale = useLocale();
  const vitals = VITALS.flatMap((name) => (draft.vitals[name] ? [`${t(name)} ${draft.vitals[name]}`] : []));
  const followUp = draft.followUpDate
    ? new Intl.DateTimeFormat(`${locale}-IN`, { dateStyle: "medium", timeZone: "UTC" }).format(
        new Date(`${draft.followUpDate}T00:00:00Z`),
      )
    : "";

  return (
    <section aria-label={t("preview")} className="flex flex-col gap-3 rounded-md border bg-card p-4 text-sm">
      {mark !== "issued" && (
        <p className="text-center text-xs font-semibold uppercase text-destructive">{t(`mark.${mark}`)}</p>
      )}
      <div className="border-b pb-2">
        <p className="text-base font-bold">{header.clinicName}</p>
        <p className="text-muted-foreground">{header.clinicAddress}</p>
        {header.doctor && (
          <p>
            {[
              header.doctor.name,
              header.doctor.qualification,
              header.doctor.registrationNo && t("regNo", { number: header.doctor.registrationNo }),
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        )}
      </div>
      <p className="flex flex-wrap justify-between gap-2">
        <span className="font-semibold">{header.patient}</span>
        <span>{header.date}</span>
      </p>
      {vitals.length > 0 && <p>{vitals.join(" · ")}</p>}
      {[
        [t("complaints"), draft.complaints],
        [t("diagnosis"), draft.diagnosis],
      ].map(
        ([label, value]) =>
          value && (
            <p key={label} className="whitespace-pre-wrap">
              <span className="font-semibold">{label}:</span> {value}
            </p>
          ),
      )}
      <p className="text-xl font-bold">℞</p>
      {draft.rows.length === 0 && <p className="text-muted-foreground">{t("noMedicines")}</p>}
      <ol className="flex list-decimal flex-col gap-2 pl-5">
        {draft.rows.map((row) => {
          const quantity = row.quantity || computeQuantity(workOut(row)).quantity;
          return (
            <li key={row.key}>
              <p className="text-base font-bold uppercase">
                {row.genericName} <span className="normal-case">{row.strength}</span>
              </p>
              <p>
                {[
                  doseText(row),
                  words(row.frequency) || row.frequency,
                  Number(row.days) > 0 && t("daysShort", { days: Number(row.days) }),
                  row.timing && timing(row.timing),
                  quantity && t("qtyShort", { quantity }),
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              {row.instructions && <p>{row.instructions}</p>}
            </li>
          );
        })}
      </ol>
      {draft.advice && (
        <p className="whitespace-pre-wrap">
          <span className="font-semibold">{t("advice")}:</span> {draft.advice}
        </p>
      )}
      {followUp && (
        <p>
          <span className="font-semibold">{t("followUp")}:</span> {followUp}
        </p>
      )}
    </section>
  );
}
