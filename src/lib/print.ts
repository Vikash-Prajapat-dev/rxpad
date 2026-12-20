import type { DrugForm, Timing } from "@prisma/client";
import { normaliseFractions, parseFrequency } from "@/lib/frequency";
import { legible } from "@/lib/legibility";
import { parseDoseCount } from "@/lib/quantity";

export type Translate = (key: string, values?: Record<string, string | number>) => string;

export interface PrintItem {
  form: DrugForm;
  dose: string;
  frequency: string;
  durationDays: number;
  timing: Timing | null;
}

const SLOTS = {
  3: ["morning", "afternoon", "night"],
  4: ["morning", "afternoon", "evening", "night"],
} as const;

/** "2" tablets becomes "2 tablets"; a dose with words in it stays as written. */
export function doseText(dose: string, form: DrugForm, t: Translate) {
  const count = parseDoseCount(dose, form);
  if (count === null) return legible(dose);
  const shown = legible(normaliseFractions(dose.replace(/[a-z]+$/i, "").trim()));
  return t(`doseUnit.${form}${count > 1 ? "S" : ""}`, { dose: shown });
}

/**
 * One medicine's directions in words. Short codes such as BD are never printed:
 * they are what patients misread.
 */
export function directions(item: PrintItem, t: Translate): string {
  const frequency = parseFrequency(item.frequency);
  const parts: string[] = [];

  if (frequency?.kind === "pattern") {
    const count = parseDoseCount(item.dose, item.form);
    const names = SLOTS[frequency.slots.length as 3 | 4];
    const amounts = frequency.value.split("-");
    // "1 tablet" each time: put the tablets beside the time of day.
    const perSlot = count === 1;
    if (!perSlot) parts.push(t("print.dose", { dose: doseText(item.dose, item.form, t) }));
    for (const [i, name] of names.entries()) {
      if (frequency.slots[i] === 0) continue;
      const amount = perSlot
        ? t(`doseUnit.${item.form}${frequency.slots[i] > 1 ? "S" : ""}`, { dose: amounts[i] })
        : amounts[i];
      parts.push(t(`frequency.${name}`, { n: amount }));
    }
    parts[parts.length - 1] += ` (${frequency.value})`;
  } else {
    parts.push(doseText(item.dose, item.form, t));
    parts.push(frequency ? t(`frequency.${frequency.value}`) : item.frequency);
  }

  // Mid-sentence here, unlike on the form. Hindi has no capitals.
  if (item.timing) parts.push(t(`timing.${item.timing}`).toLowerCase());
  parts.push(t("print.duration", { days: item.durationDays }));
  return parts.join(", ");
}
