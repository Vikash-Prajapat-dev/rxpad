import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  prescription: { findFirst: vi.fn(), updateMany: vi.fn() },
  prescriptionItem: { deleteMany: vi.fn(), createMany: vi.fn() },
  drug: { findMany: vi.fn() },
  user: { findFirst: vi.fn() },
  $transaction: vi.fn(),
}));
vi.mock("@/lib/db", () => ({ prisma: db }));
vi.mock("@/lib/session", () => ({ getCurrentUser: vi.fn() }));

import { clinicDate } from "@/lib/dates";
import { updatePrescription } from "@/lib/prescriptions";
import { newPatientSchema, prescriptionSchema, splitAllergies } from "@/lib/schemas";

const item = {
  drugId: "d1",
  genericName: "Paracetamol",
  strength: "500 mg",
  form: "TABLET",
  dose: "1",
  frequency: "b.d.",
  durationDays: 5,
};
const draft = (items: object[]) => prescriptionSchema.parse({ patientId: "p1", items });

describe("draft input", () => {
  it("stores the frequency in one spelling", () => {
    expect(draft([item]).items[0].frequency).toBe("BD");
  });

  it("refuses an unreadable frequency with a clear message", () => {
    const result = prescriptionSchema.safeParse({ patientId: "p1", items: [{ ...item, frequency: "daily" }] });
    expect(result.error?.issues[0].message).toContain("1-0-1");
  });

  it.each([{ durationDays: 0 }, { durationDays: 1.5 }, { dose: " " }, { strength: "" }, { quantity: -1 }])(
    "refuses %j",
    (change) => {
      expect(prescriptionSchema.safeParse({ patientId: "p1", items: [{ ...item, ...change }] }).success).toBe(false);
    },
  );

  it("refuses a date that does not exist", () => {
    const parse = (followUpDate: string) =>
      prescriptionSchema.safeParse({ patientId: "p1", items: [], followUpDate }).success;
    expect(parse("2027-02-28")).toBe(true);
    expect(parse("2027-02-30")).toBe(false);
  });
});

describe("patients", () => {
  const patient = { name: "Asha", phone: "9000000000", age: "34", sex: "FEMALE", consent: true };

  it("needs a name and consent", () => {
    expect(newPatientSchema.safeParse(patient).success).toBe(true);
    expect(newPatientSchema.safeParse({ ...patient, name: " " }).success).toBe(false);
    expect(newPatientSchema.safeParse({ ...patient, consent: false }).success).toBe(false);
  });

  it("leaves a blank weight empty rather than zero", () => {
    expect(newPatientSchema.parse({ ...patient, weightKg: "" }).weightKg).toBeNull();
  });

  it("splits allergies typed in one box", () => {
    expect(splitAllergies("Penicillin; sulfa, ,NSAIDs")).toEqual(["Penicillin", "sulfa", "NSAIDs"]);
  });
});

it("dates the prescription by the clinic's day, not the server's", () => {
  expect(clinicDate(new Date("2026-12-31T20:00:00Z"))).toBe("2027-01-01");
});

describe("saving a draft again", () => {
  const user = { id: "doc1", role: "DOCTOR", clinicId: "c1" } as never;
  const existing = { id: "rx1", status: "DRAFT", doctorId: "doc1", year: 2026, number: 7 };
  const save = (items: object[] = [item]) => updatePrescription(user, "rx1", draft(items));

  beforeEach(() => {
    vi.resetAllMocks();
    db.prescription.findFirst.mockResolvedValue(existing);
    db.prescription.updateMany.mockResolvedValue({ count: 1 });
    db.drug.findMany.mockResolvedValue([{ id: "d1", genericName: "paracetamol" }]);
    db.$transaction.mockImplementation((work) => work(db));
  });

  const stored = () => db.prescriptionItem.createMany.mock.calls[0][0].data;

  it("works out the quantity unless the doctor typed one", async () => {
    await save([item, { ...item, quantity: 4 }]);
    expect(stored().map((row: { quantity: number }) => row.quantity)).toEqual([10, 4]);
  });

  it("drops the drug link when the row no longer names that drug", async () => {
    await save([item, { ...item, genericName: "ibuprofen" }]);
    expect(stored().map((row: { drugId: string | null }) => row.drugId)).toEqual(["d1", null]);
  });

  it.each(["PRINTED", "REVISED"])("refuses to change a %s prescription", async (status) => {
    db.prescription.findFirst.mockResolvedValue({ ...existing, status });
    await expect(save()).rejects.toMatchObject({ status: 409, code: "LOCKED" });
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it("refuses if it was printed while being saved", async () => {
    db.prescription.updateMany.mockResolvedValue({ count: 0 });
    await expect(save()).rejects.toMatchObject({ code: "LOCKED" });
    expect(db.prescriptionItem.deleteMany).not.toHaveBeenCalled();
  });

  it("does not find another clinic's prescription", async () => {
    db.prescription.findFirst.mockResolvedValue(null);
    await expect(save()).rejects.toMatchObject({ status: 404 });
    expect(db.prescription.findFirst).toHaveBeenCalledWith({ where: { id: "rx1", clinicId: "c1" } });
  });
});
