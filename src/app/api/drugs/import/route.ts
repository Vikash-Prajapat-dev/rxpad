import { audit } from "@/lib/audit";
import { NextResponse } from "next/server";
import { ApiError, assertNotDemo, withRole } from "@/lib/api";
import { importDrugCsv, MAX_CSV_BYTES } from "@/lib/drugs";

/** Body: the CSV file itself, sent as text/csv. */
export const POST = withRole(["ADMIN"], async (request, user) => {
  assertNotDemo();
  if (Number(request.headers.get("content-length")) > MAX_CSV_BYTES) {
    throw new ApiError(400, "FILE_TOO_LARGE", "CSV must be under 500 KB");
  }
  const result = await importDrugCsv(await request.text());
  await audit(user.id, "drug.import", "drug", null, result);
  return NextResponse.json(result);
});
