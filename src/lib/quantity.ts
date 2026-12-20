import type { DrugForm } from "@prisma/client";
import { normaliseFractions, parseFrequency } from "@/lib/frequency";

export const MAX_DURATION_DAYS = 365;

/** Anything bigger in a dose box is a strength (500), not a number of tablets. */
const MAX_DOSE_COUNT = 10;

const COUNTED_UNITS: Partial<Record<DrugForm, RegExp>> = {
  TABLET: /\s*(tablets?|tabs?)$/i,
  CAPSULE: /\s*(capsules?|caps?)$/i,
};

/** Tablets or capsules taken each time, or null if the dose is not a count. */
export function parseDoseCount(dose: string, form: DrugForm): number | null {
  const unit = COUNTED_UNITS[form];
  if (!unit) return null;
  const text = normaliseFractions(dose.trim().replace(unit, ""));

  let count: number;
  const fraction = /^(\d*)([½¼])$/.exec(text);
  if (fraction) count = Number(fraction[1]) + (fraction[2] === "½" ? 0.5 : 0.25);
  else if (/^\d+(\.\d{1,2})?$/.test(text)) count = Number(text);
  else return null;

  return count > 0 && count <= MAX_DOSE_COUNT ? count : null;
}

export type QuantityReason = "FREQUENCY" | "DURATION" | "MANUAL_FORM" | "SOS" | "DOSE" | "PATTERN_DOSE";

export type QuantityResult = { quantity: number } | { quantity: null; reason: QuantityReason };

const none = (reason: QuantityReason): QuantityResult => ({ quantity: null, reason });

/**
 * Tablets or capsules to dispense: doses per day x dose count x days, rounded up
 * over the whole course. Liquids and the rest are entered by the doctor.
 */
export function computeQuantity(row: {
  dose: string;
  frequency: string;
  durationDays: number;
  form: DrugForm;
}): QuantityResult {
  const frequency = parseFrequency(row.frequency);
  if (!frequency) return none("FREQUENCY");
  const days = row.durationDays;
  if (!Number.isInteger(days) || days < 1 || days > MAX_DURATION_DAYS) return none("DURATION");
  if (!COUNTED_UNITS[row.form]) return none("MANUAL_FORM");
  if (frequency.kind === "sos") return none("SOS");
  const count = parseDoseCount(row.dose, row.form);
  if (count === null) return none("DOSE");
  // In "2-0-2" the numbers are already tablets, so a dose of 2 must not double it.
  if (frequency.kind === "pattern" && count !== 1) return none("PATTERN_DOSE");

  const perDay = frequency.kind === "pattern" ? frequency.perDay : frequency.perDay * count;
  // Rounding first stops 0.1 x 3 x 10 = 3.0000000000000004 becoming 4.
  return { quantity: Math.ceil(Math.round(perDay * days * 1000) / 1000) };
}
