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

/** Replaces the whole draft. Anything already printed is refused. */
export async function updatePrescription(user: CurrentUser, id: string, input: PrescriptionUpdate) {
  const existing = await prisma.prescription.findFirst({ where: { id, clinicId: user.clinicId } });
  if (!existing) throw new ApiError(404, "NOT_FOUND", "Prescription not found");
  if (existing.status !== "DRAFT") throw locked();
  const doctorId = await chooseDoctor(user, input.doctorId, existing.doctorId);
  const items = await toItems(input.items);

  await prisma.$transaction(async (db) => {
    // Checked again inside the transaction in case it was printed meanwhile.
    const { count } = await db.prescription.updateMany({
      where: { id, status: "DRAFT" },
      data: { ...toColumns(input), doctorId },
    });
    if (count === 0) throw locked();
    await db.prescriptionItem.deleteMany({ where: { prescriptionId: id } });
    await db.prescriptionItem.createMany({ data: items.map((item) => ({ ...item, prescriptionId: id })) });
  });
  return { id, year: existing.year, number: existing.number };
}

const withDetails = {
  items: { orderBy: { position: "asc" } },
  doctor: { select: { id: true, name: true } },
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
