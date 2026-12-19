import { describe, expect, it } from "vitest";
import { MAX_IMAGE_BYTES, toImageDataUrl } from "@/lib/image";
import { passwordFingerprint, verifyPassword, hashPassword } from "@/lib/password";
import { createLimiter } from "@/lib/rate-limit";
import { missingDoctorFields, userSchema } from "@/lib/schemas";
import en from "@/messages/en.json";
import hi from "@/messages/hi.json";

describe("login limiter", () => {
  it("blocks after 5 failures and opens again after the window", () => {
    const limiter = createLimiter(5, 1000);
    for (let i = 0; i < 4; i++) limiter.fail("a", 0);
    expect(limiter.isBlocked("a", 0)).toBe(false);
    limiter.fail("a", 0);
    expect(limiter.isBlocked("a", 999)).toBe(true);
    expect(limiter.isBlocked("b", 0)).toBe(false);
    expect(limiter.isBlocked("a", 1000)).toBe(false);
  });
});

describe("passwords", () => {
  it("verifies, rejects, and never accepts an unknown user", async () => {
    const hash = await hashPassword("correct horse");
    expect(hash).toMatch(/^\$2[aby]\$12\$/);
    expect(await verifyPassword("correct horse", hash)).toBe(true);
    expect(await verifyPassword("wrong", hash)).toBe(false);
    expect(await verifyPassword("no-such-user", undefined)).toBe(false);
    expect(passwordFingerprint(hash)).not.toBe(passwordFingerprint(`${hash}x`));
  }, 30_000);
});

describe("uploaded images", () => {
  it("accepts PNG and JPEG by content only", () => {
    expect(toImageDataUrl(new Uint8Array([0xff, 0xd8, 0xff, 0x00]))).toMatch(/^data:image\/jpeg;/);
    expect(toImageDataUrl(new TextEncoder().encode("<svg onload=alert(1)>"))).toBeNull();
    const huge = new Uint8Array(MAX_IMAGE_BYTES + 1);
    huge.set([0xff, 0xd8, 0xff]);
    expect(toImageDataUrl(huge)).toBeNull();
  });
});

describe("users", () => {
  const base = { name: "A", phone: "9000000009", role: "DOCTOR", password: "long enough" };

  it("needs a doctor's qualification and registration number", () => {
    const parsed = userSchema.parse({ ...base, qualification: "", registrationNo: "  " });
    expect(missingDoctorFields(parsed)).toEqual(["qualification", "registrationNo"]);
    expect(missingDoctorFields({ ...parsed, role: "ASSISTANT" })).toEqual([]);
  });

  it("checks phone and password length", () => {
    expect(userSchema.safeParse({ ...base, phone: "123" }).success).toBe(false);
    expect(userSchema.safeParse({ ...base, password: "short" }).success).toBe(false);
    // 30 Hindi letters are 90 bytes, more than bcrypt reads.
    expect(userSchema.safeParse({ ...base, password: "क".repeat(30) }).success).toBe(false);
  });
});

it("has the same message keys in English and Hindi", () => {
  const keys = (value: object, prefix = ""): string[] =>
    Object.entries(value).flatMap(([key, child]) =>
      typeof child === "string" ? [prefix + key] : keys(child, `${prefix}${key}.`),
    );
  expect(keys(hi).sort()).toEqual(keys(en).sort());
});
