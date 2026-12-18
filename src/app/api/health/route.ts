import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

// Public on purpose (Docker health check). It returns no data about the clinic.
export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json({ status: "ok", database: "ok" });
  } catch (error) {
    console.error("Health check failed", error);
    return NextResponse.json(
      { error: { code: "DATABASE_UNAVAILABLE", message: "Database is not reachable" } },
      { status: 503 },
    );
  }
}
