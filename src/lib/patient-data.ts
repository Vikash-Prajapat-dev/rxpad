import { ApiError } from "@/lib/api";
import { prisma } from "@/lib/db";

/** Everything held about one patient, for the patient's copy. */
export async function exportPatient(clinicId: string, id: string) {
  const patient = await prisma.patient.findFirst({
    where: { id, clinicId },
    include: {
      prescriptions: {
        orderBy: { createdAt: "asc" },
        include: { items: { orderBy: { position: "asc" } }, doctor: { select: { name: true } } },
      },
    },
  });
  if (!patient) throw new ApiError(404, "NOT_FOUND", "Patient not found");
  return { exportedAt: new Date().toISOString(), patient };
}

/** Erases the patient and every prescription written for them. Not reversible. */
export async function deletePatient(clinicId: string, id: string) {
  const patient = await prisma.patient.findFirst({ where: { id, clinicId } });
  if (!patient) throw new ApiError(404, "NOT_FOUND", "Patient not found");
  const [, deleted] = await prisma.$transaction([
    // Versions point at each other, so the links go first.
    prisma.prescription.updateMany({ where: { patientId: id }, data: { parentId: null } }),
    prisma.prescription.deleteMany({ where: { patientId: id } }),
    prisma.patient.delete({ where: { id } }),
  ]);
  return { prescriptions: deleted.count };
}
