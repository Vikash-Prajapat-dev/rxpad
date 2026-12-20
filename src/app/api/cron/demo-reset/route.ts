import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { apiError } from "@/lib/api";
import { prisma } from "@/lib/db";
import { isDemo } from "@/lib/demo";
import { resetDemo } from "@/lib/demo-reset";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const digest = (value: string) => createHash("sha256").update(value).digest();

/**
 * The demo's nightly reset, called by Vercel Cron. No user is signed in, so it
 * is guarded by CRON_SECRET instead of a role. It does not exist outside demo
 * mode, and Docker Compose never passes CRON_SECRET to a clinic's app.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET ?? "";
  if (!isDemo() || secret.length < 16) return apiError(404, "NOT_FOUND", "Not found");
  const sent = request.headers.get("authorization") ?? "";
  if (!timingSafeEqual(digest(sent), digest(`Bearer ${secret}`))) {
    return apiError(401, "UNAUTHENTICATED", "Wrong secret");
  }
  try {
    await resetDemo(prisma);
  } catch (error) {
    console.error("Demo reset failed", error);
    return apiError(500, "INTERNAL", "Reset failed");
  }
  return NextResponse.json({ reset: true });
}
