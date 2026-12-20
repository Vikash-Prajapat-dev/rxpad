/** The two language files stay in step. */
import { describe, expect, it } from "vitest";
import en from "@/messages/en.json";
import hi from "@/messages/hi.json";

function flatten(value: object, prefix = ""): Map<string, string> {
  const out = new Map<string, string>();
  for (const [key, entry] of Object.entries(value)) {
    if (typeof entry === "string") out.set(prefix + key, entry);
    else for (const [k, v] of flatten(entry, `${prefix}${key}.`)) out.set(k, v);
  }
  return out;
}

const english = flatten(en);
const hindi = flatten(hi);
// Argument names, so an English plural form matches a plain Hindi placeholder.
const placeholders = (text: string) => [...new Set([...text.matchAll(/\{(\w+)[,}]/g)].map((m) => m[1]))].sort();

// Names and codes that are written the same in Hindi.
const SAME_IN_HINDI = new Set(["rx.spo2", "landing.github"]);

describe("messages", () => {
  it("have the same keys in English and Hindi", () => {
    expect([...hindi.keys()].sort()).toEqual([...english.keys()].sort());
  });

  it("use the same placeholders", () => {
    for (const [key, text] of english) expect(placeholders(hindi.get(key)!), key).toEqual(placeholders(text));
  });

  it("are actually in Hindi", () => {
    const untranslated = [...hindi].filter(([key, text]) => !SAME_IN_HINDI.has(key) && !/[ऀ-ॿ]/.test(text));
    expect(untranslated.map(([key]) => key)).toEqual([]);
  });

  it("have no empty text", () => {
    for (const [key, text] of [...english, ...hindi]) expect(text.trim(), key).not.toBe("");
  });
});
