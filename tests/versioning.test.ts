import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  prescription: {
    findFirst: vi.fn(),
    create: vi.fn(),
    updateMany: vi.fn(),
    deleteMany: vi.fn(),
  },
  patient: { findUniqueOrThrow: vi.fn() },
  user: { findUniqueOrThrow: vi.fn() },
  clinic: { findUniqueOrThrow: vi.fn() },
  $transaction: vi.fn(),
}));
vi.mock("@/lib/db", () => ({ prisma: db }));
vi.mock("@/lib/session", () => ({ getCurrentUser: vi.fn() }));

import { discardRevision, lockPrescription, revisePrescription } from "@/lib/prescriptions";

const doctor = { id: "doc2", role: "DOCTOR", clinicId: "c1" } as never;
const stamp = "2026-12-20T10:00:00.000Z";
const draft = {
  id: "rx1",
  status: "DRAFT",
  clinicId: "c1",
  patientId: "p1",
  doctorId: "doc1",
  year: 2026,
  number: 7,
  version: 1,
  parentId: null as string | null,
  revision: null as null | { id: string; status: string },
  items: [],
};

beforeEach(() => {
  vi.resetAllMocks();
  db.$transaction.mockImplementation((work) => work(db));
  db.prescription.updateMany.mockResolvedValue({ count: 1 });
  db.patient.findUniqueOrThrow.mockResolvedValue({ name: "Asha", age: 34, sex: "FEMALE", weightKg: null, allergies: [] });
  db.user.findUniqueOrThrow.mockResolvedValue({ name: "Dr B", qualification: "MBBS", registrationNo: "R2" });
  db.clinic.findUniqueOrThrow.mockResolvedValue({ name: "Clinic", address: "Road", phone: "1" });
});

describe("locking", () => {
  const lock = () => lockPrescription(doctor, "rx1", stamp);
  const written = () => db.prescription.updateMany.mock.calls[0][0];

  it("locks in the locking doctor's name and keeps what was printed", async () => {
    db.prescription.findFirst.mockResolvedValue(draft);
    await lock();
    expect(written().where).toEqual({ id: "rx1", status: "DRAFT", updatedAt: new Date(stamp) });
    expect(written().data).toMatchObject({
      status: "PRINTED",
      doctorId: "doc2",
      snapshot: {
        patient: { name: "Asha", age: 34 },
        doctor: { name: "Dr B", registrationNo: "R2" },
        clinic: { name: "Clinic" },
      },
    });
  });

  it("refuses a draft that changed since the doctor saw it", async () => {
    db.prescription.findFirst.mockResolvedValue(draft);
    db.prescription.updateMany.mockResolvedValue({ count: 0 });
    await expect(lock()).rejects.toMatchObject({ status: 409, code: "CHANGED" });
  });

  it.each(["PRINTED", "REVISED"])("refuses to lock a %s prescription again", async (status) => {
    db.prescription.findFirst.mockResolvedValue({ ...draft, status });
    await expect(lock()).rejects.toMatchObject({ code: "LOCKED" });
    expect(db.prescription.updateMany).not.toHaveBeenCalled();
  });

  it("marks the earlier version as revised only when the new one is locked", async () => {
    db.prescription.findFirst.mockResolvedValue({ ...draft, version: 2, parentId: "rx0" });
    await lock();
    expect(db.prescription.updateMany).toHaveBeenLastCalledWith({ where: { id: "rx0" }, data: { status: "REVISED" } });
  });
});

describe("revising", () => {
  const locked = { ...draft, status: "PRINTED", complaints: "Fever", vitals: null };

  it("makes version 2 with the same number, linked to its parent", async () => {
    db.prescription.findFirst.mockResolvedValue(locked);
    db.prescription.create.mockResolvedValue({ id: "rx2" });
    await expect(revisePrescription(doctor, "rx1")).resolves.toEqual({ id: "rx2" });
    expect(db.prescription.create.mock.calls[0][0].data).toMatchObject({
      year: 2026,
      number: 7,
      version: 2,
      parentId: "rx1",
      doctorId: "doc2",
      complaints: "Fever",
    });
    // The original stays valid until the revision is locked.
    expect(db.prescription.updateMany).not.toHaveBeenCalled();
  });

  it("returns the revision already being written", async () => {
    db.prescription.findFirst.mockResolvedValue({ ...locked, revision: { id: "rx2", status: "DRAFT" } });
    await expect(revisePrescription(doctor, "rx1")).resolves.toEqual({ id: "rx2" });
    expect(db.prescription.create).not.toHaveBeenCalled();
  });

  it("refuses an old version that was already replaced", async () => {
    db.prescription.findFirst.mockResolvedValue({ ...locked, revision: { id: "rx2", status: "PRINTED" } });
    await expect(revisePrescription(doctor, "rx1")).rejects.toMatchObject({ code: "SUPERSEDED" });
  });

  it("has nothing to revise while still a draft", async () => {
    db.prescription.findFirst.mockResolvedValue(draft);
    await expect(revisePrescription(doctor, "rx1")).rejects.toMatchObject({ code: "NOT_LOCKED" });
  });
});

describe("discarding", () => {
  it("only ever removes an unlocked revision", async () => {
    db.prescription.deleteMany.mockResolvedValue({ count: 1 });
    await discardRevision(doctor, "rx2");
    expect(db.prescription.deleteMany).toHaveBeenCalledWith({
      where: { id: "rx2", clinicId: "c1", status: "DRAFT", parentId: { not: null } },
    });
  });

  it("says so when there is nothing it may remove", async () => {
    db.prescription.deleteMany.mockResolvedValue({ count: 0 });
    await expect(discardRevision(doctor, "rx1")).rejects.toMatchObject({ status: 409 });
  });
});
