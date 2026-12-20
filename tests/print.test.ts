import { createTranslator } from "next-intl";
import { describe, expect, it } from "vitest";
import { checkPrescription } from "@/lib/checks";
import { parseCsv, toCsv } from "@/lib/csv";
import { legible } from "@/lib/legibility";
import { directions, type PrintItem, type Translate } from "@/lib/print";
import en from "@/messages/en.json";
import hi from "@/messages/hi.json";

const english = createTranslator({ locale: "en", messages: en }) as unknown as Translate;
const hindi = createTranslator({ locale: "hi", messages: hi }) as unknown as Translate;

describe("legibility rules", () => {
  it.each([
    [".5 mg", "0.5 mg"],
    ["5.0 mg", "5 mg"],
    ["2.50 mg", "2.5 mg"],
    ["10.05 mg", "10.05 mg"],
    ["0.5%", "0.5%"],
    ["100 mg", "100 mg"],
    ["50 µg", "50 mcg"],
    ["125 mg/5 ml", "125 mg/5 ml"],
  ])("prints %j as %j", (typed, printed) => {
    expect(legible(typed)).toBe(printed);
  });
});

describe("directions in words", () => {
  const item: PrintItem = { form: "TABLET", dose: "1", frequency: "BD", durationDays: 5, timing: "AFTER_FOOD" };
  const say = (changes: Partial<PrintItem> = {}, t = english) => directions({ ...item, ...changes }, t);

  it("never prints the short code", () => {
    expect(say()).toBe("1 tablet, twice a day, after food, for 5 days");
  });

  it("puts the tablets beside each time of day for a pattern", () => {
    expect(say({ frequency: "1-0-1", timing: null })).toBe("morning 1 tablet, night 1 tablet (1-0-1), for 5 days");
    expect(say({ frequency: "½-0-2", timing: null })).toBe("morning ½ tablet, night 2 tablets (½-0-2), for 5 days");
  });

  it("keeps a liquid's dose apart from the pattern", () => {
    expect(say({ form: "SYRUP", dose: "5 ml", frequency: "1-0-1", timing: null })).toBe(
      "Dose 5 ml, morning 1, night 1 (1-0-1), for 5 days",
    );
  });

  it("tidies the dose", () => {
    expect(say({ form: "SYRUP", dose: "2.50 ml", timing: null, durationDays: 1 })).toBe("2.5 ml, twice a day, for 1 day");
  });

  it("says it in Hindi", () => {
    expect(say({}, hindi)).toBe("1 गोली, दिन में दो बार, खाने के बाद, 5 दिन तक");
    expect(say({ frequency: "1-0-1", dose: "1", timing: null }, hindi)).toBe("सुबह 1 गोली, रात 1 गोली (1-0-1), 5 दिन तक");
  });
});

describe("directions that can be read two ways", () => {
  const warn = (dose: string, frequency: string) =>
    checkPrescription([{ key: "a", genericName: "x", dose, frequency, form: "TABLET" }], {
      allergies: [],
      hints: [],
      brands: {},
    }).map((w) => w.type);

  it("warns when a pattern and a dose other than 1 are both given", () => {
    expect(warn("2", "2-0-2")).toEqual(["ambiguous"]);
  });

  it.each([["1", "2-0-2"], ["2", "BD"], ["500 mg", "1-0-1"]])("is quiet for %j with %j", (dose, frequency) => {
    expect(warn(dose, frequency)).toEqual([]);
  });
});

describe("CSV export", () => {
  it("quotes what needs quoting and reads back the same", () => {
    const rows = [["a,b", 'say "hi"', "line\nbreak", "खाना", 5]];
    expect(parseCsv(toCsv(rows))).toEqual([["a,b", 'say "hi"', "line\nbreak", "खाना", "5"]]);
  });

  it.each(["=1+1", "+cmd", "-2", "@SUM(A1)"])("stops %j running as a formula", (text) => {
    expect(parseCsv(toCsv([[text]]))[0][0]).toBe(`'${text}`);
  });
});
