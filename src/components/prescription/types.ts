import type { DrugForm } from "@prisma/client";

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

export const workOut = (row: Row) => ({
  dose: row.dose,
  frequency: row.frequency,
  form: row.form,
  durationDays: Number(row.days),
});
