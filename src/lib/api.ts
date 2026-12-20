import { Prisma, type Role } from "@prisma/client";
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { isDemo } from "@/lib/demo";
import { getCurrentUser, type CurrentUser } from "@/lib/session";

export const apiError = (status: number, code: string, message: string) =>
  NextResponse.json({ error: { code, message } }, { status });

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

/** For changes that one visitor of the public demo could use to spoil it for others. */
export function assertNotDemo() {
  if (isDemo()) throw new ApiError(403, "DEMO_LOCKED", "Switched off in the public demo");
}

/** Browsers send Origin on cross-site writes; it must match the host called. */
function isForeignOrigin(request: Request) {
  if (request.method === "GET" || request.method === "HEAD") return false;
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    return new URL(origin).host !== request.headers.get("host");
  } catch {
    return true;
  }
}

type Context<P> = { params: Promise<P> };

/** Every API route except health and auth goes through this role check. */
export function withRole<P = Record<string, never>>(
  roles: Role[],
  handler: (request: Request, user: CurrentUser, context: Context<P>) => Promise<Response>,
) {
  return async (request: Request, context: Context<P>): Promise<Response> => {
    try {
      if (isForeignOrigin(request)) {
        return apiError(403, "FORBIDDEN_ORIGIN", "Request from another site refused");
      }
      const user = await getCurrentUser();
      if (!user) return apiError(401, "UNAUTHENTICATED", "Sign in first");
      if (!roles.includes(user.role)) {
        return apiError(403, "FORBIDDEN", "Your role cannot do this");
      }
      return await handler(request, user, context);
    } catch (error) {
      if (error instanceof ApiError) return apiError(error.status, error.code, error.message);
      if (error instanceof ZodError) {
        const message = error.issues
          .map((issue) => `${issue.path.join(".") || "body"}: ${issue.message}`)
          .join("; ");
        return apiError(400, "INVALID_INPUT", message);
      }
      if (error instanceof SyntaxError) return apiError(400, "INVALID_JSON", "Body is not valid JSON");
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === "P2002") return apiError(409, "ALREADY_EXISTS", "That entry already exists");
        if (error.code === "P2025") return apiError(404, "NOT_FOUND", "Not found");
      }
      console.error(error);
      return apiError(500, "INTERNAL", "Something went wrong");
    }
  };
}
