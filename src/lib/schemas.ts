import { z } from "zod";
import { FREQUENCY_ERROR, parseFrequency } from "@/lib/frequency";
import { MAX_DURATION_DAYS } from "@/lib/quantity";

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

/** "Penicillin; sulfa" or "Penicillin, sulfa" typed in one box. */
export const splitAllergies = (value: string) =>
  value
    .split(/[;,\n]/)
    .map((allergy) => allergy.trim())
    .filter(Boolean);

export const patientSchema = z.object({
  name: required(80),
  phone,
  age: z.coerce.number().int().min(0).max(130),
  sex: z.enum(["MALE", "FEMALE", "OTHER"]),
  weightKg: z
    .union([z.literal(""), z.null(), z.coerce.number().positive().max(400)])
    .optional()
    .transform((value) => (typeof value === "number" ? Math.round(value * 100) / 100 : null)),
  allergies: z.array(z.string().trim().min(1).max(60)).max(30).default([]),
});

/** The patient must have been told why the details are kept. */
export const newPatientSchema = patientSchema.extend({ consent: z.literal(true) });

export const itemSchema = z.object({
  drugId: optional(60),
  genericName: required(120),
  strength: required(60),
  form: z.enum(["TABLET", "CAPSULE", "SYRUP", "INJECTION", "DROPS", "OINTMENT"]),
  dose: required(40),
  frequency: z
    .string()
    .max(40)
    .transform((value, context) => {
      const frequency = parseFrequency(value);
      if (frequency) return frequency.value;
      context.addIssue({ code: "custom", message: FREQUENCY_ERROR });
      return z.NEVER;
    }),
  durationDays: z.number().int().min(1).max(MAX_DURATION_DAYS),
  timing: z.enum(["BEFORE_FOOD", "AFTER_FOOD"]).nullish().transform((value) => value ?? null),
  instructions: optional(200),
  // Null means "work it out"; a number is what the doctor typed.
  quantity: z.number().positive().max(100_000).nullish().transform((value) => value ?? null),
});

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => new Date(`${value}T00:00:00Z`).toJSON()?.startsWith(value), "Not a date");

export const VITALS = ["bp", "pulse", "temperature", "weight", "spo2"] as const;

export const prescriptionSchema = z.object({
  patientId: required(60),
  // Only read when an assistant prepares the draft; a doctor writes their own.
  doctorId: optional(60),
  complaints: optional(2000),
  diagnosis: optional(2000),
  advice: optional(2000),
  followUpDate: z
    .union([z.literal(""), z.null(), isoDate])
    .optional()
    .transform((value) => value || null),
  vitals: z
    .object(Object.fromEntries(VITALS.map((name) => [name, optional(20)])) as Record<
      (typeof VITALS)[number],
      ReturnType<typeof optional>
    >)
    .partial()
    .default({}),
  items: z.array(itemSchema).max(30),
});

/** When the draft was last saved, as the screen being edited saw it. */
const stamp = z.iso.datetime();

export const prescriptionUpdateSchema = prescriptionSchema
  .omit({ patientId: true })
  .extend({ updatedAt: stamp.optional() });

export const lockSchema = z.object({ updatedAt: stamp });

export const templateSchema = z.object({
  kind: z.literal("TEMPLATE"),
  name: required(80),
  items: z.array(itemSchema).min(1).max(30),
});

export const hintSchema = z
  .object({
    drugAGeneric: required(120).transform((value) => value.toLowerCase()),
    drugBGeneric: required(120).transform((value) => value.toLowerCase()),
    severity: z.enum(["INFO", "CAUTION"]),
    message: required(300),
  })
  .refine((hint) => hint.drugAGeneric !== hint.drugBGeneric, {
    path: ["drugBGeneric"],
    message: "Choose two different medicines",
  })
  // One order per pair, so A+B and B+A cannot both exist.
  .transform((hint) => {
    const [drugAGeneric, drugBGeneric] = [hint.drugAGeneric, hint.drugBGeneric].sort();
    return { ...hint, drugAGeneric, drugBGeneric };
  });

export type PrescriptionInput = z.infer<typeof prescriptionSchema>;
export type PrescriptionUpdate = z.infer<typeof prescriptionUpdateSchema>;
