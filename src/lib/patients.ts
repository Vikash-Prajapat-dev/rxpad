import type { z } from "zod";
import { ApiError } from "@/lib/api";
import { prisma } from "@/lib/db";
import type { patientSchema } from "@/lib/schemas";

type PatientInput = z.infer<typeof patientSchema>;

const LIMIT = 30;

/** Name or phone, newest first. An empty search lists recent registrations. */
export async function searchPatients(clinicId: string, query: string) {
  const text = query.trim().slice(0, 80);
  const patients = await prisma.patient.findMany({
    where: {
      clinicId,
      anonymised: false,
      ...(text && {
        OR: [{ name: { contains: text, mode: "insensitive" } }, { phone: { contains: text } }],
      }),
    },
    orderBy: { createdAt: "desc" },
    take: LIMIT,
  });
  return patients.map(toPatient);
}

export async function findPatient(clinicId: string, id: string, { includeAnonymised = false } = {}) {
  const patient = await prisma.patient.findFirst({
    where: { id, clinicId, ...(!includeAnonymised && { anonymised: false }) },
  });
  if (!patient) throw new ApiError(404, "NOT_FOUND", "Patient not found");
  return toPatient(patient);
}

export const createPatient = async (clinicId: string, data: PatientInput) =>
  toPatient(await prisma.patient.create({ data: { ...data, clinicId, consentAt: new Date() } }));

export async function updatePatient(clinicId: string, id: string, data: PatientInput) {
  const { count } = await prisma.patient.updateMany({ where: { id, clinicId, anonymised: false }, data });
  if (count === 0) throw new ApiError(404, "NOT_FOUND", "Patient not found");
}

/** Decimal is not a plain value, so it cannot be passed to the browser. */
const toPatient = <T extends { weightKg: { toString(): string } | null }>(patient: T) => ({
  ...patient,
  weightKg: patient.weightKg === null ? null : Number(patient.weightKg),
});
