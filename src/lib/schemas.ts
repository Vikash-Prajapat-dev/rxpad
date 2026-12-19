import { z } from "zod";

const required = (max: number) => z.string().trim().min(1).max(max);

/** Empty form fields are stored as null. */
const optional = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((value) => value || null);

const phone = z.string().trim().regex(/^\d{10}$/, "Enter a 10 digit phone number");

export const passwordSchema = z
  .string()
  .min(8, "Use at least 8 characters")
  // bcrypt ignores everything after 72 bytes.
  .refine((value) => new TextEncoder().encode(value).length <= 72, "Password is too long");

export const loginSchema = z.object({ phone, password: z.string().min(1).max(200) });

export const profileSchema = z.object({
  name: required(80),
  qualification: optional(120),
  registrationNo: optional(60),
});

export const userSchema = profileSchema.extend({
  phone,
  role: z.enum(["ADMIN", "DOCTOR", "ASSISTANT"]),
  password: passwordSchema,
});

/** A doctor's name, qualification and registration number are printed. */
export function missingDoctorFields(data: {
  role: string;
  qualification: string | null;
  registrationNo: string | null;
}): string[] {
  if (data.role !== "DOCTOR") return [];
  return (["qualification", "registrationNo"] as const).filter((field) => !data[field]);
}

export const passwordChangeSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: passwordSchema,
});

export const passwordResetSchema = passwordChangeSchema.pick({ newPassword: true });

export const clinicSchema = z.object({
  name: required(120),
  address: required(300),
  phone: required(40),
  footer: optional(200),
  paperSize: z.enum(["A4", "A5"]),
  printLanguage: z.enum(["en", "hi"]),
});

export const drugSchema = z.object({
  genericName: required(120).transform((value) => value.toLowerCase()),
  strength: required(60),
  form: z.enum(["TABLET", "CAPSULE", "SYRUP", "INJECTION", "DROPS", "OINTMENT"]),
  brands: z.array(z.string().trim().min(1).max(60)).max(20).default([]),
  defaultDose: optional(60),
  notes: optional(300),
  active: z.boolean().default(true),
});

export type DrugInput = z.infer<typeof drugSchema>;

/** Brand names typed in one box, separated by ";". */
export const splitBrands = (value: string) =>
  value
    .split(";")
    .map((brand) => brand.trim())
    .filter(Boolean);

export const favouriteSchema = z.object({
  kind: z.literal("FAVOURITE"),
  drugId: z.string().min(1).max(60),
});
