/**
 * Reads what a doctor types in the frequency box. Anything not listed here is
 * refused (null): a guessed frequency is worse than asking again.
 */
export type Frequency =
  | { kind: "code"; value: keyof typeof CODES; perDay: number }
  | { kind: "sos"; value: "SOS"; perDay: null }
  | { kind: "pattern"; value: string; slots: number[]; perDay: number };

const CODES = { OD: 1, BD: 2, TDS: 3, QID: 4, HS: 1 } as const;

export const FREQUENCY_CHOICES = [...Object.keys(CODES), "SOS", "1-0-1", "1-1-1", "0-0-1"];

export const FREQUENCY_ERROR = "Use OD, BD, TDS, QID, HS, SOS or a pattern such as 1-0-1";

const FRACTIONS: Record<string, number> = { "½": 0.5, "¼": 0.25 };
const MAX_PER_SLOT = 10;

/** "1/2", "0.5" and "1 1/2" become "½" and "1½". */
export const normaliseFractions = (text: string) =>
  text
    .replace(/1\/2/g, "½")
    .replace(/1\/4/g, "¼")
    .replace(/(\d)\s+(?=[½¼])/g, "$1")
    .replace(/(\d*)\.(5|25)(?!\d)/g, (_match, whole: string, part: string) =>
      (whole === "0" ? "" : whole) + (part === "5" ? "½" : "¼"),
    );

function slotAmount(text: string): number | null {
  const match = /^(\d{0,2})([½¼]?)$/.exec(text);
  if (!match || text === "") return null;
  const amount = Number(match[1]) + (FRACTIONS[match[2]] ?? 0);
  return amount <= MAX_PER_SLOT ? amount : null;
}

export function parseFrequency(input: string): Frequency | null {
  const text = input.trim().toUpperCase();

  const code = text.replace(/\./g, "");
  if (code === "SOS") return { kind: "sos", value: "SOS", perDay: null };
  if (Object.hasOwn(CODES, code)) {
    const value = code as keyof typeof CODES;
    return { kind: "code", value, perDay: CODES[value] };
  }

  // Phones often turn "-" into a longer dash.
  const parts = normaliseFractions(text)
    .split(/[-–—]/)
    .map((part) => part.trim());
  if (parts.length !== 3 && parts.length !== 4) return null;

  const slots: number[] = [];
  for (const part of parts) {
    const amount = slotAmount(part);
    if (amount === null) return null;
    slots.push(amount);
  }
  const perDay = slots.reduce((sum, amount) => sum + amount, 0);
  return perDay > 0 ? { kind: "pattern", value: parts.join("-"), slots, perDay } : null;
}
