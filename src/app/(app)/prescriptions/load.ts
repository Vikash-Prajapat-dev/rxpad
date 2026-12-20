import { getLocale } from "next-intl/server";
import { clinicDate, formatDate } from "@/lib/dates";
import { prisma } from "@/lib/db";
import type { CurrentUser } from "@/lib/session";

/** What both editor pages show around the draft. */
export async function editorContext(user: CurrentUser, patientName: string, at: Date) {
  const [clinic, doctors, locale] = await Promise.all([
    prisma.clinic.findUniqueOrThrow({ where: { id: user.clinicId } }),
    prisma.user.findMany({
      where: { clinicId: user.clinicId, role: "DOCTOR" },
      select: { id: true, name: true, qualification: true, registrationNo: true, active: true },
      orderBy: { name: "asc" },
    }),
    getLocale(),
  ]);
  return {
    header: {
      clinicName: clinic.name,
      clinicAddress: clinic.address,
      date: formatDate(at, locale),
      patient: patientName,
    },
    doctors,
    today: clinicDate(),
  };
}
