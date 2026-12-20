import { getLocale } from "next-intl/server";
import type { PickedDrug } from "@/components/prescription/drug-picker";
import { toRow } from "@/components/prescription/types";
import type { CheckContext } from "@/lib/checks";
import { clinicDate, formatDate } from "@/lib/dates";
import { prisma } from "@/lib/db";
import { favouriteDrugs } from "@/lib/drugs";
import type { CurrentUser } from "@/lib/session";
import { templatesWithItems } from "@/lib/templates";

/** What the warnings compare against. */
async function checkContext(allergies: string[]): Promise<CheckContext> {
  const [hints, drugs] = await Promise.all([
    prisma.interactionHint.findMany({
      select: { drugAGeneric: true, drugBGeneric: true, severity: true, message: true },
    }),
    prisma.drug.findMany({ where: { brands: { isEmpty: false } }, select: { genericName: true, brands: true } }),
  ]);
  const brands = Object.fromEntries(
    drugs.flatMap((drug) => drug.brands.map((brand) => [brand.toLowerCase(), drug.genericName])),
  );
  return { allergies, hints, brands };
}

/** What both editor pages show around the draft. */
export async function editorContext(
  user: CurrentUser,
  patient: { name: string; allergies: string[] },
  at: Date,
) {
  const isDoctor = user.role === "DOCTOR";
  const [clinic, doctors, locale, checks, favourites, templates] = await Promise.all([
    prisma.clinic.findUniqueOrThrow({ where: { id: user.clinicId } }),
    prisma.user.findMany({
      where: { clinicId: user.clinicId, role: "DOCTOR" },
      select: { id: true, name: true, qualification: true, registrationNo: true, active: true },
      orderBy: { name: "asc" },
    }),
    getLocale(),
    checkContext(patient.allergies),
    isDoctor ? favouriteDrugs(user.id) : [],
    isDoctor ? templatesWithItems(user.id) : null,
  ]);
  return {
    header: {
      clinicName: clinic.name,
      clinicAddress: clinic.address,
      date: formatDate(at, locale),
      patient: patient.name,
    },
    doctors,
    today: clinicDate(),
    checks,
    favourites: favourites.map(
      ({ id, genericName, strength, form, defaultDose }): PickedDrug => ({
        drugId: id,
        genericName,
        strength,
        form,
        defaultDose,
      }),
    ),
    templates:
      templates &&
      templates.map(({ id, name, items }) => ({
        id,
        name,
        rows: items.map((item, i) => toRow(item, `${id}-${i}`)),
      })),
    signAs: isDoctor ? user.name : undefined,
  };
}
