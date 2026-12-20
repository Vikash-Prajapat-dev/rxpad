import type { Prisma } from "@prisma/client";
import { ApiError } from "@/lib/api";
import { toCsv } from "@/lib/csv";
import { clinicDate } from "@/lib/dates";
import { prisma } from "@/lib/db";
import { summarise } from "@/lib/report-summary";
import type { CurrentUser } from "@/lib/session";

const DAY = 24 * 60 * 60 * 1000;

/** "from" and "to" are clinic dates, both included. Defaults to the last 30 days. */
export function parseRange(from?: string | null, to?: string | null) {
  const range = { from: from || clinicDate(new Date(Date.now() - 29 * DAY)), to: to || clinicDate() };
  const start = new Date(`${range.from}T00:00:00+05:30`);
  const end = new Date(new Date(`${range.to}T00:00:00+05:30`).getTime() + DAY);
  if (![range.from, range.to].every((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)) || !(start < end)) {
    throw new ApiError(400, "INVALID_RANGE", "Give from and to as YYYY-MM-DD, from no later than to");
  }
  return { ...range, start, end };
}

/** Issued prescriptions, latest version only. A doctor sees their own. */
const issued = (user: CurrentUser, start: Date, end: Date): Prisma.PrescriptionWhereInput => ({
  clinicId: user.clinicId,
  status: "PRINTED",
  printedAt: { gte: start, lt: end },
  doctorId: user.role === "DOCTOR" ? user.id : undefined,
});

export async function reportSummary(user: CurrentUser, from?: string | null, to?: string | null) {
  const range = parseRange(from, to);
  const [prescriptions, drugs] = await Promise.all([
    prisma.prescription.findMany({
      where: issued(user, range.start, range.end),
      select: { printedAt: true, items: { select: { genericName: true, drugId: true } } },
    }),
    prisma.drug.findMany({ select: { genericName: true, brands: true } }),
  ]);
  const brands = Object.fromEntries(
    drugs.flatMap((d) => d.brands.map((brand) => [brand.toLowerCase(), d.genericName])),
  );
  return {
    from: range.from,
    to: range.to,
    ...summarise(
      prescriptions.map((p) => ({ day: clinicDate(p.printedAt!), items: p.items })),
      brands,
      new Set(drugs.map((d) => d.genericName)),
    ),
  };
}

/** One line per medicine. Phone numbers are left out. */
export async function prescriptionsCsv(user: CurrentUser, from?: string | null, to?: string | null) {
  const range = parseRange(from, to);
  const prescriptions = await prisma.prescription.findMany({
    where: issued(user, range.start, range.end),
    orderBy: { printedAt: "asc" },
    include: {
      items: { orderBy: { position: "asc" } },
      patient: { select: { name: true, age: true, sex: true } },
      doctor: { select: { name: true } },
    },
  });
  const header = "number,version,date,doctor,patient,age,sex,diagnosis,generic_name,strength,form,dose,frequency,days,timing,instructions,quantity";
  const rows = prescriptions.flatMap((p) =>
    (p.items.length > 0 ? p.items : [null]).map((item) => [
      `${p.year}/${p.number}`,
      p.version,
      clinicDate(p.printedAt!),
      p.doctor.name,
      p.patient.name,
      p.patient.age,
      p.patient.sex,
      p.diagnosis,
      item?.genericName.toUpperCase(),
      item?.strength,
      item?.form,
      item?.dose,
      item?.frequency,
      item?.durationDays,
      item?.timing,
      item?.instructions,
      item?.quantity == null ? null : Number(item.quantity),
    ]),
  );
  return { csv: toCsv([header.split(","), ...rows]), count: prescriptions.length, ...range };
}
