import type { DrugForm } from "@prisma/client";
import { parseFrequency } from "@/lib/frequency";
import { parseDoseCount } from "@/lib/quantity";

/**
 * Warnings shown while writing. They compare names only: no warning does not
 * mean a medicine is safe, and nothing here ever blocks the doctor.
 */
export interface Hint {
  drugAGeneric: string;
  drugBGeneric: string;
  severity: "INFO" | "CAUTION";
  message: string;
}

export interface CheckContext {
  allergies: string[];
  hints: Hint[];
  /** Lower-case brand name to the generic name it stands for. */
  brands: Record<string, string>;
}

export interface CheckRow {
  key: string;
  genericName: string;
  /** Given only to spot directions that can be read two ways. */
  dose?: string;
  frequency?: string;
  form?: DrugForm;
}

export type Warning =
  | { type: "allergy"; keys: string[]; drug: string; allergy: string }
  | { type: "duplicate"; keys: string[]; drug: string }
  | { type: "ambiguous"; keys: string[]; drug: string; dose: string; frequency: string }
  | { type: "interaction"; keys: string[]; drugs: [string, string]; severity: Hint["severity"]; message: string };

/**
 * Drug families a patient may name instead of one medicine. Deliberately short
 * and not complete: extend it here as the medicine list grows.
 */
const FAMILIES: { names: string[]; members: string[] }[] = [
  {
    names: ["penicillin"],
    members: ["amoxicillin", "ampicillin", "cloxacillin", "dicloxacillin", "flucloxacillin", "piperacillin", "benzylpenicillin"],
  },
  {
    names: ["cephalosporin"],
    members: ["cefadroxil", "cefalexin", "cephalexin", "cefixime", "cefpodoxime", "cefuroxime", "ceftriaxone", "cefaclor"],
  },
  {
    names: ["sulfa", "sulpha", "sulfonamide", "sulphonamide"],
    members: ["cotrimoxazole", "sulfamethoxazole", "sulfadiazine", "sulfasalazine", "sulfacetamide"],
  },
  {
    names: ["nsaid"],
    members: ["aspirin", "ibuprofen", "diclofenac", "aceclofenac", "naproxen", "mefenamic acid", "etoricoxib", "piroxicam", "ketorolac", "indomethacin"],
  },
  {
    names: ["quinolone", "fluoroquinolone"],
    members: ["ciprofloxacin", "ofloxacin", "levofloxacin", "norfloxacin", "moxifloxacin"],
  },
  {
    names: ["macrolide"],
    members: ["azithromycin", "clarithromycin", "erythromycin", "roxithromycin"],
  },
];

/** Words people add that are not part of a medicine's name. */
const FILLER = /\b(allergy|allergic|to|drugs?|group|antibiotics?)\b/g;

const clean = (text: string) => text.toLowerCase().replace(/\s+/g, " ").trim();

/** The generic ingredients of a name, looking through brands and "a + b". */
export function ingredients(name: string, brands: Record<string, string>): string[] {
  const typed = clean(name);
  return (brands[typed] ?? typed).split("+").map(clean).filter(Boolean);
}

/** True when `phrase` appears in `text` as whole words. */
const hasWords = (text: string, phrase: string) => ` ${text} `.includes(` ${phrase} `);

function allergyTerms(allergy: string, brands: Record<string, string>): string[] {
  const term = clean(clean(allergy).replace(FILLER, " "));
  // Short or generic words would match half the list.
  if (term.length < 3 || term === "acid") return [];
  const family = FAMILIES.find((f) => f.names.some((name) => term === name || term === `${name}s`));
  return family ? family.members : ingredients(term, brands);
}

export function checkPrescription(rows: CheckRow[], context: CheckContext): Warning[] {
  const parts = rows.map((row) => ({
    ...row,
    ingredients: ingredients(row.genericName, context.brands),
  }));
  const warnings: Warning[] = [];

  for (const allergy of context.allergies) {
    const terms = allergyTerms(allergy, context.brands);
    for (const row of parts) {
      const typed = clean(row.genericName);
      const names = [typed, ...row.ingredients];
      if (terms.some((term) => names.some((name) => hasWords(name, term) || name === term))) {
        warnings.push({ type: "allergy", keys: [row.key], drug: typed, allergy });
      }
    }
  }

  const uses = new Map<string, string[]>();
  for (const row of parts) {
    for (const ingredient of new Set(row.ingredients)) {
      uses.set(ingredient, [...(uses.get(ingredient) ?? []), row.key]);
    }
  }
  for (const [drug, keys] of uses) {
    if (keys.length > 1) warnings.push({ type: "duplicate", keys, drug });
  }

  // "2" tablets with "2-0-2" could mean 2 or 4 at a time.
  for (const row of rows) {
    const frequency = row.frequency ? parseFrequency(row.frequency) : null;
    if (!row.form || !row.dose || frequency?.kind !== "pattern") continue;
    const count = parseDoseCount(row.dose, row.form);
    if (count !== null && count !== 1) {
      warnings.push({
        type: "ambiguous",
        keys: [row.key],
        drug: clean(row.genericName),
        dose: row.dose.trim(),
        frequency: frequency.value,
      });
    }
  }

  for (const hint of context.hints) {
    const a = clean(hint.drugAGeneric);
    const b = clean(hint.drugBGeneric);
    // A hint may name a combination exactly as the list does.
    const has = (row: (typeof parts)[number], drug: string) =>
      row.ingredients.includes(drug) || row.ingredients.join(" + ") === drug;
    for (const first of parts.filter((row) => has(row, a))) {
      for (const second of parts.filter((row) => has(row, b) && row.key !== first.key)) {
        warnings.push({
          type: "interaction",
          keys: [first.key, second.key],
          drugs: [a, b],
          severity: hint.severity,
          message: hint.message,
        });
      }
    }
  }

  return warnings;
}
