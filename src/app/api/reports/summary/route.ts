import { NextResponse } from "next/server";
import { withRole } from "@/lib/api";
import { audit } from "@/lib/audit";
import { reportSummary } from "@/lib/reports";

export const GET = withRole(["ADMIN", "DOCTOR"], async (request, user) => {
  const params = new URL(request.url).searchParams;
  const summary = await reportSummary(user, params.get("from"), params.get("to"));
  await audit(user.id, "reports.view", "report", null, { from: summary.from, to: summary.to });
  return NextResponse.json(summary);
});
