import type { DrugForm, Prisma, TemplateKind } from "@prisma/client";
import { ApiError } from "@/lib/api";
import { prisma } from "@/lib/db";
import { parseDrugCsv } from "@/lib/seed-csv";
import { drugSchema } from "@/lib/schemas";

export const MAX_CSV_BYTES = 500_000;

export interface DrugRow {
  id: string;
  genericName: string;
  strength: string;
  form: DrugForm;
  brands: string[];
  defaultDose: string | null;
  notes: string | null;
  active: boolean;
}

/** Matches generic or brand names; names that start with the text come first. */
export function searchDrugs(query: string, { includeInactive = false, limit = 20 } = {}) {
  const text = query.trim().slice(0, 100);
  const escaped = text.replace(/[\\%_]/g, "\\$&");
  return prisma.$queryRaw<DrugRow[]>`
    SELECT id, generic_name AS "genericName", strength, form, brands,
           default_dose AS "defaultDose", notes, active
    FROM drugs
    WHERE (${includeInactive} OR active)
      AND (generic_name ILIKE ${`%${escaped}%`}
           OR EXISTS (SELECT 1 FROM unnest(brands) AS brand WHERE brand ILIKE ${`%${escaped}%`}))
    ORDER BY (generic_name ILIKE ${`${escaped}%`}) DESC, generic_name, strength
    LIMIT ${limit}`;
}

/**
 * Adds new drugs and updates ones with the same name, strength and form.
 * Empty cells leave the existing value alone.
 */
export async function importDrugCsv(text: string) {
  if (Buffer.byteLength(text) > MAX_CSV_BYTES) {
    throw new ApiError(400, "FILE_TOO_LARGE", "CSV must be under 500 KB");
  }
  let rows;
  try {
    rows = parseDrugCsv(text).map((row, index) => {
      const result = drugSchema.safeParse(row);
      if (!result.success) {
        const field = result.error.issues[0].path.join(".");
        throw new Error(`CSV record ${index + 1}: ${field} is not valid`);
      }
      return result.data;
    });
  } catch (error) {
    throw new ApiError(400, "INVALID_CSV", error instanceof Error ? error.message : "Bad CSV");
  }
  if (rows.length === 0) throw new ApiError(400, "INVALID_CSV", "The CSV has no rows");

  const key = (row: { genericName: string; strength: string; form: string }) =>
    [row.genericName, row.strength, row.form].join("\u0000");
  const unique = [...new Map(rows.map((row) => [key(row), row])).values()];

  const existing = new Map(
    (
      await prisma.drug.findMany({
        where: { genericName: { in: unique.map((row) => row.genericName) } },
        select: { id: true, genericName: true, strength: true, form: true },
      })
    ).map((drug) => [key(drug), drug.id]),
  );

  const toAdd = unique.filter((row) => !existing.has(key(row)));
  const toUpdate = unique.filter((row) => existing.has(key(row)));
  await prisma.$transaction([
    prisma.drug.createMany({ data: toAdd }),
    ...toUpdate.map((row) =>
      prisma.drug.update({
        where: { id: existing.get(key(row)) },
        data: {
          brands: row.brands.length > 0 ? row.brands : undefined,
          defaultDose: row.defaultDose ?? undefined,
          notes: row.notes ?? undefined,
        },
      }),
    ),
  ]);
  return { added: toAdd.length, updated: toUpdate.length };
}

const favouriteId = (userId: string, drugId: string) => `fav:${userId}:${drugId}`;

export async function addFavourite(userId: string, drugId: string) {
  const drug = await prisma.drug.findFirst({ where: { id: drugId, active: true } });
  if (!drug) throw new ApiError(404, "NOT_FOUND", "Drug not found");
  const { genericName, strength, form } = drug;
  return prisma.template.upsert({
    where: { id: favouriteId(userId, drugId) },
    update: {},
    create: {
      id: favouriteId(userId, drugId),
      ownerId: userId,
      kind: "FAVOURITE",
      name: `${genericName} ${strength}`,
      items: [{ drugId, genericName, strength, form }],
    },
  });
}

export async function removeTemplate(userId: string, id: string) {
  const { count } = await prisma.template.deleteMany({ where: { id, ownerId: userId } });
  if (count === 0) throw new ApiError(404, "NOT_FOUND", "Not found");
}

export const removeFavourite = (userId: string, drugId: string) =>
  removeTemplate(userId, favouriteId(userId, drugId));

export const listTemplates = (userId: string, kind?: TemplateKind) =>
  prisma.template.findMany({ where: { ownerId: userId, kind }, orderBy: { name: "asc" } });

/** Saving under a name already used replaces that template. */
export async function saveTemplate(userId: string, name: string, items: object[]) {
  const existing = await prisma.template.findFirst({
    where: { ownerId: userId, kind: "TEMPLATE", name: { equals: name, mode: "insensitive" } },
  });
  const data = { name, items: items as Prisma.InputJsonValue };
  return existing
    ? prisma.template.update({ where: { id: existing.id }, data })
    : prisma.template.create({ data: { ...data, ownerId: userId, kind: "TEMPLATE" } });
}

export async function renameTemplate(userId: string, id: string, name: string) {
  const { count } = await prisma.template.updateMany({
    where: { id, ownerId: userId, kind: "TEMPLATE" },
    data: { name },
  });
  if (count === 0) throw new ApiError(404, "NOT_FOUND", "Not found");
}

/** The doctor's starred medicines that are still in the list. */
export async function favouriteDrugs(userId: string) {
  const favourites = await listTemplates(userId, "FAVOURITE");
  return prisma.drug.findMany({
    where: { id: { in: favourites.map((f) => f.id.split(":")[2]) }, active: true },
    orderBy: [{ genericName: "asc" }, { strength: "asc" }],
  });
}
