import { ingredients } from "@/lib/checks";

export interface ReportRow {
  /** The clinic's date, "2026-12-20". */
  day: string;
  items: { genericName: string; drugId: string | null }[];
}

export function summarise(
  prescriptions: ReportRow[],
  brands: Record<string, string>,
  generics: Set<string>,
) {
  const days = new Map<string, number>();
  const drugs = new Map<string, number>();
  const entries = { generic: 0, brand: 0, unlisted: 0 };

  for (const prescription of prescriptions) {
    days.set(prescription.day, (days.get(prescription.day) ?? 0) + 1);
    for (const item of prescription.items) {
      const typed = item.genericName.toLowerCase().trim();
      if (item.drugId || generics.has(typed)) entries.generic++;
      else if (brands[typed]) entries.brand++;
      else entries.unlisted++;
      const name = ingredients(typed, brands).join(" + ");
      drugs.set(name, (drugs.get(name) ?? 0) + 1);
    }
  }

  return {
    total: prescriptions.length,
    perDay: [...days].sort(([a], [b]) => a.localeCompare(b)).map(([day, count]) => ({ day, count })),
    topDrugs: [...drugs]
      .sort(([a, x], [b, y]) => y - x || a.localeCompare(b))
      .slice(0, 10)
      .map(([name, count]) => ({ name, count })),
    entries,
  };
}
