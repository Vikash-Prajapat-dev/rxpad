import { NextResponse } from "next/server";
import { ApiError, withRole } from "@/lib/api";
import { importDrugCsv, MAX_CSV_BYTES } from "@/lib/drugs";

/** Body: the CSV file itself, sent as text/csv. */
export const POST = withRole(["ADMIN"], async (request) => {
  if (Number(request.headers.get("content-length")) > MAX_CSV_BYTES) {
    throw new ApiError(400, "FILE_TOO_LARGE", "CSV must be under 500 KB");
  }
  return NextResponse.json(await importDrugCsv(await request.text()));
});
