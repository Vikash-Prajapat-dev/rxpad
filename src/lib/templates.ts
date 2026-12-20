import { z } from "zod";
import { listTemplates } from "@/lib/drugs";
import { itemSchema } from "@/lib/schemas";

/** A doctor's templates with their medicines. Unreadable ones are left out. */
export async function templatesWithItems(userId: string) {
  const templates = await listTemplates(userId, "TEMPLATE");
  return templates.flatMap((template) => {
    const items = z.array(itemSchema).safeParse(template.items);
    return items.success ? [{ id: template.id, name: template.name, items: items.data }] : [];
  });
}
