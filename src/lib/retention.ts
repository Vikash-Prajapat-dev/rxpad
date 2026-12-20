import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";

export const ANONYMISED_NAME = "Anonymised";
const DEFAULT_DAYS = 365;
/** A typo such as "1" would wipe the names of current patients. */
const MINIMUM_DAYS = 30;

/** Null turns anonymising off. */
export function retentionDays(value: string | undefined): number | null {
  if (value === undefined || value.trim() === "") return DEFAULT_DAYS;
  const days = Number(value);
  return Number.isInteger(days) && days >= MINIMUM_DAYS ? days : null;
}

/**
 * Removes name, phone and allergies of patients with nothing new since the
 * cut-off, including from the copies kept in locked prescriptions.
 */
export async function anonymiseOldPatients(days: number, now = new Date()) {
  const cutoff = new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
  const patients = await prisma.patient.findMany({
    where: {
      anonymised: false,
      createdAt: { lt: cutoff },
      prescriptions: { none: { OR: [{ createdAt: { gte: cutoff } }, { printedAt: { gte: cutoff } }] } },
    },
    select: { id: true, prescriptions: { select: { id: true, snapshot: true } } },
  });

  for (const patient of patients) {
    await prisma.$transaction([
      prisma.patient.update({
        where: { id: patient.id },
        data: { name: ANONYMISED_NAME, phone: "", allergies: [], anonymised: true },
      }),
      ...patient.prescriptions.flatMap((prescription) => {
        const snapshot = prescription.snapshot as { patient?: object } | null;
        if (!snapshot?.patient) return [];
        const scrubbed = {
          ...snapshot,
          patient: { ...snapshot.patient, name: ANONYMISED_NAME, allergies: [] },
        };
        return [
          prisma.prescription.update({
            where: { id: prescription.id },
            data: { snapshot: scrubbed as Prisma.InputJsonValue },
          }),
        ];
      }),
    ]);
  }
  return patients.map((patient) => patient.id);
}
