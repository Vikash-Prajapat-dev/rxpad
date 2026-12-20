import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseCsv } from "../src/lib/csv";
import { seedDemoClinic } from "../src/lib/demo-seed";
import { parseDrugCsv, parseHintCsv } from "../src/lib/seed-csv";

const read = (name: string) => readFileSync(`prisma/seed-data/${name}`, "utf8");
const drugs = parseDrugCsv(read("drugs.csv"));
const hints = parseHintCsv(read("interaction-hints.csv"));

describe("parseCsv", () => {
  it("handles quotes, CRLF, BOM and blank lines", () => {
    expect(parseCsv('\uFEFFa,b\r\n"x, y","say ""hi"""\r\n\r\n')).toEqual([
      ["a", "b"],
      ["x, y", 'say "hi"'],
    ]);
  });

  it("refuses an unclosed quote", () => {
    expect(() => parseCsv('a\n"oops')).toThrow(/unclosed/);
  });
});

describe("drug CSV", () => {
  const header = "generic_name,strength,form,brands,default_dose,notes\n";

  it("normalises names, forms and brands", () => {
    expect(parseDrugCsv(`${header}Paracetamol,500 mg,tablet,Crocin; Calpol,,`)).toEqual([
      {
        genericName: "paracetamol",
        strength: "500 mg",
        form: "TABLET",
        brands: ["Crocin", "Calpol"],
        defaultDose: null,
        notes: null,
      },
    ]);
  });

  it("names the bad record", () => {
    expect(() => parseDrugCsv(`${header}x,1 mg,powder,,,`)).toThrow(/record 1: form/);
  });

  it("refuses a missing column", () => {
    expect(() => parseDrugCsv("generic_name\nx")).toThrow(/missing columns/);
  });
});

describe("bundled seed data", () => {
  it("has at least 150 generic names and no duplicate rows", () => {
    expect(new Set(drugs.map((d) => d.genericName)).size).toBeGreaterThanOrEqual(150);
    const keys = drugs.map((d) => `${d.genericName}|${d.strength}|${d.form}`);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("has at least 20 unique hints that only name listed drugs", () => {
    const names = new Set(drugs.map((d) => d.genericName));
    expect(hints.length).toBeGreaterThanOrEqual(20);
    expect(new Set(hints.map((h) => `${h.drugAGeneric}|${h.drugBGeneric}`)).size).toBe(hints.length);
    const unknown = hints
      .flatMap((h) => [h.drugAGeneric, h.drugBGeneric])
      .filter((name) => !names.has(name));
    expect(unknown).toEqual([]);
  });
});

describe("demo clinic", () => {
  it("seeds 3 doctors, 1 assistant, 1 admin and 30 invented patients", async () => {
    let users: { role: string }[] = [];
    let patients: { name: string; phone: string }[] = [];
    const createMany = <T>(keep: (rows: T[]) => void) => async ({ data }: { data: T[] }) => {
      keep(data);
      return { count: data.length };
    };
    const db = {
      clinic: { upsert: async () => ({}) },
      user: { count: async () => 0, createMany: createMany<{ role: string }>((rows) => (users = rows)) },
      patient: { createMany: createMany<{ name: string; phone: string }>((rows) => (patients = rows)) },
    };
    await seedDemoClinic(db as never, async () => "hash");

    expect(users.map((u) => u.role).sort()).toEqual(["ADMIN", "ASSISTANT", "DOCTOR", "DOCTOR", "DOCTOR"]);
    expect(new Set(patients.map((p) => p.name)).size).toBe(30);
    // Numbers that cannot belong to anyone.
    expect(patients.every((p) => /^00000\d{5}$/.test(p.phone))).toBe(true);
  });
});
