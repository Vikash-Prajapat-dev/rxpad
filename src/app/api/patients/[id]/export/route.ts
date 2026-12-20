import { withRole } from "@/lib/api";
import { audit } from "@/lib/audit";
import { exportPatient } from "@/lib/patient-data";

export const GET = withRole<{ id: string }>(["ADMIN", "DOCTOR"], async (_request, user, { params }) => {
  const { id } = await params;
  const data = await exportPatient(user.clinicId, id);
  await audit(user.id, "patient.export", "patient", id);
  return new Response(JSON.stringify(data, null, 2), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="patient-${id}.json"`,
      "cache-control": "no-store",
    },
  });
});
