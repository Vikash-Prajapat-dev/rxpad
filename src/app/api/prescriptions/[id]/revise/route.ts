import { NextResponse } from "next/server";
import { withRole } from "@/lib/api";
import { revisePrescription } from "@/lib/prescriptions";

export const POST = withRole<{ id: string }>(["DOCTOR"], async (_request, user, { params }) =>
  NextResponse.json({ prescription: await revisePrescription(user, (await params).id) }, { status: 201 }),
);
