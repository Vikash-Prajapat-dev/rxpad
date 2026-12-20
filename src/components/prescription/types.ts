import type { DrugForm } from "@prisma/client";
import { computeQuantity } from "@/lib/quantity";

/** A medicine row as typed. Numbers stay text until saving. */
export interface Row {
  key: string;
  drugId: string | null;
  genericName: string;
  strength: string;
  form: DrugForm;
  dose: string;
  frequency: string;
  days: string;
  timing: "" | "BEFORE_FOOD" | "AFTER_FOOD";
  instructions: string;
  /** Empty means "use the worked out quantity". */
  quantity: string;
  /** The dose came from the medicine list, so the disclaimer is shown. */
  doseHint: boolean;
}

export interface Draft {
  doctorId: string;
  complaints: string;
  diagnosis: string;
  advice: string;
  followUpDate: string;
  vitals: Record<string, string>;
  rows: Row[];
}

export const emptyDraft: Draft = {
  doctorId: "",
  complaints: "",
  diagnosis: "",
  advice: "",
  followUpDate: "",
  vitals: {},
  rows: [],
};

export const workOut = (row: Row) => ({
  dose: row.dose,
  frequency: row.frequency,
  form: row.form,
  durationDays: Number(row.days),
});

/** A medicine from the database or a template, as the editor holds it. */
export interface StoredItem {
  drugId?: string | null;
  genericName: string;
  strength: string;
  form: DrugForm;
  dose: string;
  frequency: string;
  durationDays: number;
  timing?: "BEFORE_FOOD" | "AFTER_FOOD" | null;
  instructions?: string | null;
  quantity?: number | { toString(): string } | null;
}

export function toRow(item: StoredItem, key: string): Row {
  // A stored quantity that differs from the sum was typed by hand.
  const worked = computeQuantity(item).quantity;
  const stored = item.quantity == null ? null : Number(item.quantity);
  return {
    key,
    drugId: item.drugId ?? null,
    genericName: item.genericName,
    strength: item.strength,
    form: item.form,
    dose: item.dose,
    frequency: item.frequency,
    days: String(item.durationDays),
    timing: item.timing ?? "",
    instructions: item.instructions ?? "",
    quantity: stored === null || stored === worked ? "" : String(stored),
    doseHint: false,
  };
}

/** A row as the API takes it. */
export const toItem = ({ key: _key, days, quantity, timing, doseHint: _hint, ...row }: Row) => ({
  ...row,
  durationDays: Number(days),
  timing: timing || null,
  quantity: quantity === "" ? null : Number(quantity),
});
