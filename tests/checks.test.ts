import { describe, expect, it } from "vitest";
import { checkPrescription, type CheckContext } from "@/lib/checks";

const context = (changes: Partial<CheckContext> = {}): CheckContext => ({
  allergies: [],
  hints: [],
  brands: { combiflam: "ibuprofen + paracetamol", dolo: "paracetamol", "dolo 650": "paracetamol" },
  ...changes,
});

const check = (names: string[], changes: Partial<CheckContext> = {}) =>
  checkPrescription(
    names.map((genericName, i) => ({ key: `r${i}`, genericName })),
    context(changes),
  );

const allergic = (allergy: string, drug: string) =>
  check([drug], { allergies: [allergy] }).some((w) => w.type === "allergy");

describe("allergy", () => {
  it.each([
    ["amoxicillin", "amoxicillin"],
    ["Amoxicillin", "AMOXICILLIN + clavulanic acid"],
    ["penicillin", "amoxicillin"],
    ["Penicillins", "amoxicillin + clavulanic acid"],
    ["penicillin allergy", "amoxicillin"],
    ["sulfa", "cotrimoxazole"],
    ["sulpha drugs", "silver sulfadiazine"],
    ["NSAIDs", "diclofenac"],
    ["NSAID", "aspirin"],
    ["cephalosporin", "cefixime"],
    ["paracetamol", "ibuprofen + paracetamol"],
    ["Combiflam", "ibuprofen"],
    ["paracetamol", "Dolo 650"],
  ])("allergy %j flags %j", (allergy, drug) => {
    expect(allergic(allergy, drug)).toBe(true);
  });

  it.each([
    ["sulfa", "ferrous sulfate"],
    ["sulfa", "zinc sulphate"],
    ["NSAIDs", "paracetamol"],
    ["penicillin", "azithromycin"],
    ["dust", "cetirizine"],
    ["a", "amoxicillin"],
    ["acid", "folic acid"],
  ])("allergy %j does not flag %j", (allergy, drug) => {
    expect(allergic(allergy, drug)).toBe(false);
  });

  it("says which row and which allergy", () => {
    expect(check(["cetirizine", "amoxicillin"], { allergies: ["Penicillin"] })).toEqual([
      { type: "allergy", keys: ["r1"], drug: "amoxicillin", allergy: "Penicillin" },
    ]);
  });
});

describe("duplicates", () => {
  it("flags the same generic twice, whatever the capitals", () => {
    expect(check(["paracetamol", "Paracetamol"])).toEqual([
      { type: "duplicate", keys: ["r0", "r1"], drug: "paracetamol" },
    ]);
  });

  it("finds a generic inside a combination or behind a brand", () => {
    expect(check(["ibuprofen + paracetamol", "Dolo"])).toEqual([
      { type: "duplicate", keys: ["r0", "r1"], drug: "paracetamol" },
    ]);
  });

  it("is quiet for different medicines", () => {
    expect(check(["paracetamol", "cetirizine"])).toEqual([]);
  });
});

describe("interaction hints", () => {
  const hints = [
    { drugAGeneric: "aspirin", drugBGeneric: "ibuprofen", severity: "CAUTION" as const, message: "Stomach risk." },
  ];

  it("shows the hint for a pair, in either order", () => {
    expect(check(["ibuprofen", "aspirin"], { hints })).toEqual([
      {
        type: "interaction",
        keys: ["r1", "r0"],
        drugs: ["aspirin", "ibuprofen"],
        severity: "CAUTION",
        message: "Stomach risk.",
      },
    ]);
  });

  it("looks inside combinations", () => {
    expect(check(["aspirin", "Combiflam"], { hints })[0]).toMatchObject({ type: "interaction", keys: ["r0", "r1"] });
  });

  it("needs two different rows", () => {
    expect(check(["ibuprofen"], { hints })).toEqual([]);
  });
});
