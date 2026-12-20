import type { DrugForm } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { computeQuantity, parseDoseCount } from "@/lib/quantity";

describe("dose count", () => {
  it.each([
    ["1", 1],
    ["2", 2],
    ["½", 0.5],
    ["1/2", 0.5],
    ["0.5", 0.5],
    ["1½", 1.5],
    ["1 1/2", 1.5],
    ["1 tab", 1],
    ["2 Tablets", 2],
    ["½ tablet", 0.5],
  ])("reads %j for a tablet", (dose, count) => {
    expect(parseDoseCount(dose, "TABLET")).toBe(count);
  });

  it("reads capsule words for a capsule", () => {
    expect(parseDoseCount("2 caps", "CAPSULE")).toBe(2);
    expect(parseDoseCount("1 capsule", "CAPSULE")).toBe(1);
  });

  // A strength typed in the dose box must never be counted as tablets.
  it.each(["500 mg", "500", "5 ml", "one", "", "0", "-1", "1-2", "2 caps"])(
    "does not count %j for a tablet",
    (dose) => {
      expect(parseDoseCount(dose, "TABLET")).toBeNull();
    },
  );
});

const row = (dose: string, frequency: string, durationDays: number, form: DrugForm = "TABLET") =>
  computeQuantity({ dose, frequency, durationDays, form });

describe("quantity = doses per day x dose count x days", () => {
  it.each([
    ["1", "OD", 5, 5],
    ["1", "BD", 5, 10],
    ["1", "TDS", 3, 9],
    ["1", "QID", 7, 28],
    ["1", "HS", 30, 30],
    ["2", "BD", 5, 20],
    ["½", "BD", 10, 10],
  ])("%s x %s x %i days = %i tablets", (dose, frequency, days, quantity) => {
    expect(row(dose, frequency, days)).toEqual({ quantity });
  });

  it("rounds tablets up over the whole course, not per dose", () => {
    expect(row("½", "OD", 5)).toEqual({ quantity: 3 });
    expect(row("1½", "OD", 3)).toEqual({ quantity: 5 });
  });

  it("does not round up because of floating point error", () => {
    expect(row("0.1", "TDS", 10)).toEqual({ quantity: 3 });
  });

  it("counts capsules the same way", () => {
    expect(row("1", "BD", 5, "CAPSULE")).toEqual({ quantity: 10 });
  });
});

describe("patterns already give the amount at each time", () => {
  it("adds up the slots", () => {
    expect(row("1", "1-0-1", 5)).toEqual({ quantity: 10 });
    expect(row("1 tab", "2-0-2", 5)).toEqual({ quantity: 20 });
    expect(row("1", "½-0-½", 5)).toEqual({ quantity: 5 });
    expect(row("1", "½-0-0", 5)).toEqual({ quantity: 3 });
  });

  it("does not multiply a second time when the dose is not 1", () => {
    expect(row("2", "2-0-2", 5)).toEqual({ quantity: null, reason: "PATTERN_DOSE" });
  });
});

describe("quantities the doctor has to enter", () => {
  it.each(["SYRUP", "DROPS", "INJECTION", "OINTMENT"] as const)("leaves %s to the doctor", (form) => {
    expect(row("5 ml", "BD", 5, form)).toEqual({ quantity: null, reason: "MANUAL_FORM" });
  });

  it("cannot count medicine taken only when needed", () => {
    expect(row("1", "SOS", 5)).toEqual({ quantity: null, reason: "SOS" });
  });

  it("says when the dose is not a count", () => {
    expect(row("500 mg", "BD", 5)).toEqual({ quantity: null, reason: "DOSE" });
  });

  it("says when the frequency or the days are not usable", () => {
    expect(row("1", "daily", 5)).toEqual({ quantity: null, reason: "FREQUENCY" });
    expect(row("1", "BD", 0)).toEqual({ quantity: null, reason: "DURATION" });
    expect(row("1", "BD", 2.5)).toEqual({ quantity: null, reason: "DURATION" });
    expect(row("1", "BD", Number.NaN)).toEqual({ quantity: null, reason: "DURATION" });
  });
});
