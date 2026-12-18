import { z } from "zod";
import { parseCsvRecords } from "./csv";

const optionalText = z
  .string()
  .transform((value) => (value === "" ? null : value));

const genericName = z.string().min(1).transform((value) => value.toLowerCase());

const drugRow = z.object({
  generic_name: genericName,
  strength: z.string().min(1),
  form: z
    .string()
    .transform((value) => value.toUpperCase())
    .pipe(
      z.enum(["TABLET", "CAPSULE", "SYRUP", "INJECTION", "DROPS", "OINTMENT"]),
    ),
  // Several brand names are separated by ";".
  brands: z.string().transform((value) =>
    value
      .split(";")
      .map((brand) => brand.trim())
      .filter(Boolean),
  ),
  default_dose: optionalText,
  notes: optionalText,
});

const hintRow = z.object({
  drug_a: genericName,
  drug_b: genericName,
  severity: z.enum(["INFO", "CAUTION"]),
  message: z.string().min(1),
});

function parseRows<T>(
  text: string,
  columns: readonly string[],
  schema: z.ZodType<T>,
): T[] {
  return parseCsvRecords(text, columns).map((record, index) => {
    const result = schema.safeParse(record);
    if (!result.success) {
      const issues = result.error.issues
        .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
        .join("; ");
      throw new Error(`CSV record ${index + 1}: ${issues}`);
    }
    return result.data;
  });
}

export function parseDrugCsv(text: string) {
  return parseRows(text, Object.keys(drugRow.shape), drugRow).map((row) => ({
    genericName: row.generic_name,
    strength: row.strength,
    form: row.form,
    brands: row.brands,
    defaultDose: row.default_dose,
    notes: row.notes,
  }));
}

export function parseHintCsv(text: string) {
  return parseRows(text, Object.keys(hintRow.shape), hintRow).map((row) => {
    // Store each pair in one order so A+B and B+A cannot both exist.
    const [drugAGeneric, drugBGeneric] = [row.drug_a, row.drug_b].sort();
    return {
      drugAGeneric,
      drugBGeneric,
      severity: row.severity,
      message: row.message,
    };
  });
}
