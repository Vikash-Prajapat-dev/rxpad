import { Prisma } from "@prisma/client";
import { ApiError } from "@/lib/api";
import { clinicDate } from "@/lib/dates";
import { prisma } from "@/lib/db";
import { findPatient } from "@/lib/patients";
import { computeQuantity } from "@/lib/quantity";
import type { PrescriptionInput, PrescriptionUpdate } from "@/lib/schemas";
import type { CurrentUser } from "@/lib/session";

/** The doctor whose name goes on the prescription. */
async function chooseDoctor(user: CurrentUser, wanted: string | null, current?: string) {
  if (user.role === "DOCTOR") return current ?? user.id;
  const id = wanted ?? current;
  if (!id) throw new ApiError(400, "DOCTOR_REQUIRED", "Choose the doctor for this prescription");
  const doctor = await prisma.user.findFirst({
    where: { id, clinicId: user.clinicId, role: "DOCTOR", active: true },
  });
  if (!doctor) throw new ApiError(400, "DOCTOR_REQUIRED", "That doctor is not available");
  return doctor.id;
}

/**
 * Rows as stored. A drug link is kept only while the row still names that drug,
 * so a retyped name is never reported as the listed medicine.
 */
async function toItems(items: PrescriptionInput["items"]) {
  const ids = items.flatMap((item) => (item.drugId ? [item.drugId] : []));
  const drugs = new Map(
    (await prisma.drug.findMany({ where: { id: { in: ids } }, select: { id: true, genericName: true } })).map(
      (drug) => [drug.id, drug.genericName],
    ),
  );
  return items.map((item, index) => {
    const listed = item.drugId ? drugs.get(item.drugId) : undefined;
    return {
      ...item,
      position: index + 1,
      drugId: listed === item.genericName.toLowerCase() ? item.drugId : null,
      quantity: item.quantity ?? computeQuantity(item).quantity,
    };
  });
}

const toColumns = (input: PrescriptionUpdate) => ({
  complaints: input.complaints,
  diagnosis: input.diagnosis,
  advice: input.advice,
  followUpDate: input.followUpDate ? new Date(`${input.followUpDate}T00:00:00Z`) : null,
  vitals: Object.fromEntries(Object.entries(input.vitals).filter(([, value]) => value)),
});

export async function createPrescription(user: CurrentUser, input: PrescriptionInput) {
  const patient = await findPatient(user.clinicId, input.patientId);
  const doctorId = await chooseDoctor(user, input.doctorId);
  const items = await toItems(input.items);
  const year = Number(clinicDate().slice(0, 4));

  return prisma.$transaction(async (db) => {
    // One at a time per clinic and year, so two desks never get the same number.
    await db.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`rx:${user.clinicId}:${year}`}))`;
    const last = await db.prescription.aggregate({
      where: { clinicId: user.clinicId, year },
      _max: { number: true },
    });
    return db.prescription.create({
      data: {
        ...toColumns(input),
        clinicId: user.clinicId,
        year,
        number: (last._max.number ?? 0) + 1,
        patientId: patient.id,
        doctorId,
        items: { create: items },
      },
      select: { id: true, year: true, number: true },
    });
  });
}

const locked = () => new ApiError(409, "LOCKED", "A printed prescription cannot be changed");
const changed = () =>
  new ApiError(409, "CHANGED", "Someone else changed this draft. Reload to see their version");

async function findOwn(user: CurrentUser, id: string) {
  const existing = await prisma.prescription.findFirst({ where: { id, clinicId: user.clinicId } });
  if (!existing) throw new ApiError(404, "NOT_FOUND", "Prescription not found");
  return existing;
}

/** Replaces the whole draft. Anything already printed is refused. */
export async function updatePrescription(user: CurrentUser, id: string, input: PrescriptionUpdate) {
  const existing = await findOwn(user, id);
  if (existing.status !== "DRAFT") throw locked();
  const seen = input.updatedAt ? new Date(input.updatedAt) : undefined;
  const updatedAt = new Date();
  const doctorId = await chooseDoctor(user, input.doctorId, existing.doctorId);
  const items = await toItems(input.items);

  await prisma.$transaction(async (db) => {
    // Checked again inside the transaction in case it was locked or saved meanwhile.
    const { count } = await db.prescription.updateMany({
      where: { id, status: "DRAFT", ...(seen && { updatedAt: seen }) },
      data: { ...toColumns(input), doctorId, updatedAt },
    });
    if (count === 0) throw seen ? changed() : locked();
    await db.prescriptionItem.deleteMany({ where: { prescriptionId: id } });
    await db.prescriptionItem.createMany({ data: items.map((item) => ({ ...item, prescriptionId: id })) });
  });
  return { id, year: existing.year, number: existing.number, updatedAt: updatedAt.toISOString() };
}

/** What the paper will say, kept so that later edits to records cannot alter it. */
export interface Snapshot {
  patient: { name: string; age: number; sex: string; weightKg: number | null; allergies: string[] };
  doctor: { name: string; qualification: string | null; registrationNo: string | null };
  clinic: { name: string; address: string; phone: string; footer?: string | null };
}

/**
 * Locks a draft in the name of the doctor doing it, who is the one signing.
 * `seenAt` is the save the doctor was looking at.
 */
export async function lockPrescription(user: CurrentUser, id: string, seenAt: string) {
  const existing = await findOwn(user, id);
  if (existing.status !== "DRAFT") throw locked();

  await prisma.$transaction(async (db) => {
    const patient = await db.patient.findUniqueOrThrow({ where: { id: existing.patientId } });
    const doctor = await db.user.findUniqueOrThrow({ where: { id: user.id } });
    const clinic = await db.clinic.findUniqueOrThrow({ where: { id: user.clinicId } });
    const snapshot: Snapshot = {
      patient: {
        name: patient.name,
        age: patient.age,
        sex: patient.sex,
        weightKg: patient.weightKg === null ? null : Number(patient.weightKg),
        allergies: patient.allergies,
      },
      doctor: {
        name: doctor.name,
        qualification: doctor.qualification,
        registrationNo: doctor.registrationNo,
      },
      clinic: { name: clinic.name, address: clinic.address, phone: clinic.phone, footer: clinic.footer },
    };
    const now = new Date();
    const { count } = await db.prescription.updateMany({
      where: { id, status: "DRAFT", updatedAt: new Date(seenAt) },
      data: {
        status: "PRINTED",
        printedAt: now,
        updatedAt: now,
        doctorId: user.id,
        snapshot: snapshot as unknown as Prisma.InputJsonValue,
      },
    });
    if (count === 0) throw changed();
    if (existing.parentId) {
      await db.prescription.updateMany({ where: { id: existing.parentId }, data: { status: "REVISED" } });
    }
  });
  return { id };
}

/** A new draft with the same number, or the one already being written. */
export async function revisePrescription(user: CurrentUser, id: string) {
  const existing = await prisma.prescription.findFirst({
    where: { id, clinicId: user.clinicId },
    include: { items: { orderBy: { position: "asc" } }, revision: { select: { id: true, status: true } } },
  });
  if (!existing) throw new ApiError(404, "NOT_FOUND", "Prescription not found");
  if (existing.status === "DRAFT") {
    throw new ApiError(409, "NOT_LOCKED", "This draft can still be edited");
  }
  if (existing.revision) {
    if (existing.revision.status === "DRAFT") return { id: existing.revision.id };
    throw new ApiError(409, "SUPERSEDED", "A newer version exists. Revise that one");
  }

  const revision = await prisma.prescription.create({
    data: {
      clinicId: existing.clinicId,
      year: existing.year,
      number: existing.number,
      version: existing.version + 1,
      parentId: existing.id,
      patientId: existing.patientId,
      doctorId: user.id,
      complaints: existing.complaints,
      diagnosis: existing.diagnosis,
      advice: existing.advice,
      followUpDate: existing.followUpDate,
      vitals: existing.vitals ?? undefined,
      items: {
        create: existing.items.map(({ id: _id, prescriptionId: _parent, ...item }) => item),
      },
    },
    select: { id: true },
  });
  return { id: revision.id };
}

/** Removes a revision started by mistake. First versions keep their number. */
export async function discardRevision(user: CurrentUser, id: string) {
  const { count } = await prisma.prescription.deleteMany({
    where: { id, clinicId: user.clinicId, status: "DRAFT", parentId: { not: null } },
  });
  if (count === 0) throw new ApiError(409, "NOT_DISCARDABLE", "Only an unlocked revision can be discarded");
}

const withDetails = {
  items: { orderBy: { position: "asc" } },
  doctor: { select: { id: true, name: true } },
  revision: { select: { id: true, status: true } },
} satisfies Prisma.PrescriptionInclude;

export const findPrescription = (clinicId: string, id: string) =>
  prisma.prescription.findFirst({ where: { id, clinicId }, include: withDetails });

export const listPrescriptions = (where: Prisma.PrescriptionWhereInput, take = 30) =>
  prisma.prescription.findMany({
    where,
    take,
    orderBy: { createdAt: "desc" },
    include: { ...withDetails, patient: { select: { id: true, name: true } } },
  });

/**
 * What "repeat last prescription" copies: the latest locked one that was not
 * replaced, or the latest draft with medicines if nothing is locked yet.
 */
export async function lastPrescription(clinicId: string, patientId: string) {
  const where = { clinicId, patientId, items: { some: {} } };
  return (
    (await prisma.prescription.findFirst({
      where: { ...where, status: "PRINTED" },
      orderBy: { printedAt: "desc" },
      include: withDetails,
    })) ??
    prisma.prescription.findFirst({
      where: { ...where, status: "DRAFT" },
      orderBy: { createdAt: "desc" },
      include: withDetails,
    })
  );
}
