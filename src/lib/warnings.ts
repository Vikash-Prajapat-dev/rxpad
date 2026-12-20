import { checkPrescription, type CheckContext } from "@/lib/checks";
import { prisma } from "@/lib/db";

/** What the warnings compare against. */
export async function checkContext(allergies: string[]): Promise<CheckContext> {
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

/** The warnings on a stored prescription, as short strings for the audit log. */
export async function warningsFor(clinicId: string, id: string): Promise<string[]> {
  const prescription = await prisma.prescription.findFirst({
    where: { id, clinicId },
    include: { items: true, patient: { select: { allergies: true } } },
  });
  if (!prescription) return [];
  const context = await checkContext(prescription.patient.allergies);
  const rows = prescription.items.map((item) => ({ ...item, key: item.id }));
  // The allergy text itself stays out of the log.
  return checkPrescription(rows, context).map(
    (w) => `${w.type}: ${w.type === "interaction" ? w.drugs.join(" + ") : w.drug}`,
  );
}
