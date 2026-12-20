import { withRole } from "@/lib/api";
import { audit } from "@/lib/audit";
import { prescriptionsCsv } from "@/lib/reports";

export const GET = withRole(["ADMIN", "DOCTOR"], async (request, user) => {
  const params = new URL(request.url).searchParams;
  const { csv, count, from, to } = await prescriptionsCsv(user, params.get("from"), params.get("to"));
  await audit(user.id, "export.prescriptions", "prescription", null, { from, to, count });
  return new Response(csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="prescriptions-${from}-to-${to}.csv"`,
      "cache-control": "no-store",
    },
  });
});
