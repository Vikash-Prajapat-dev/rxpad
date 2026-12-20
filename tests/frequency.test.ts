import { describe, expect, it } from "vitest";
import { parseFrequency } from "@/lib/frequency";

describe("frequency codes", () => {
  it.each([
    ["OD", 1],
    ["BD", 2],
    ["TDS", 3],
    ["QID", 4],
    ["HS", 1],
  ])("reads %s as %i a day", (input, perDay) => {
    expect(parseFrequency(input)).toEqual({ kind: "code", value: input, perDay });
  });

  it.each([
    ["bd", "BD"],
    [" Tds ", "TDS"],
    ["b.d.", "BD"],
    ["Q.I.D", "QID"],
  ])("ignores case, spaces and dots: %j", (input, value) => {
    expect(parseFrequency(input)?.value).toBe(value);
  });

  it("has no daily count for SOS (when needed)", () => {
    expect(parseFrequency("sos")).toEqual({ kind: "sos", value: "SOS", perDay: null });
  });
});

describe("morning-afternoon-night patterns", () => {
  it.each([
    ["1-0-1", [1, 0, 1], 2],
    ["1-1-1", [1, 1, 1], 3],
    ["0-0-1", [0, 0, 1], 1],
    ["2-0-2", [2, 0, 2], 4],
    ["1-1-1-1", [1, 1, 1, 1], 4],
  ])("reads %s", (input, slots, perDay) => {
    expect(parseFrequency(input)).toEqual({ kind: "pattern", value: input, slots, perDay });
  });

  it.each([
    ["½-0-½", "½-0-½", 1],
    ["1/2-0-1/2", "½-0-½", 1],
    ["0.5-0-0.5", "½-0-½", 1],
    ["1½-0-1", "1½-0-1", 2.5],
    ["1 1/2-0-1", "1½-0-1", 2.5],
    ["¼-0-0", "¼-0-0", 0.25],
  ])("reads fractions in %j", (input, value, perDay) => {
    expect(parseFrequency(input)).toMatchObject({ value, perDay });
  });

  it("accepts spaces and the long dash that phones type", () => {
    expect(parseFrequency(" 1 – 0 – 1 ")?.value).toBe("1-0-1");
  });
});

describe("unreadable input is refused", () => {
  it.each([
    "",
    "   ",
    "daily",
    "twice",
    "BDS",
    "2",
    "1-0",
    "1-0-1-0-1",
    "0-0-0",
    "1-x-1",
    "1--1",
    "-1-0-1",
    "1-0-1-",
    "11-0-0",
    "1/3-0-0",
    "0.3-0-0",
  ])("refuses %j", (input) => {
    expect(parseFrequency(input)).toBeNull();
  });
});
