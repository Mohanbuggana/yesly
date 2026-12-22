import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { SESSION_COOKIE, passwordMatches, verifySession } from "@/lib/auth";
import { ApiError } from "@/lib/invites";
import { authLocked, clientIp, recordAuthFailure } from "@/lib/rate-limit";
import { UuidSchema } from "@/lib/validation";

export function json(data: unknown, status = 200, headers?: HeadersInit) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "no-store", ...headers } });
}

export function errorJson(status: number, error: string, extra?: Record<string, unknown>) {
  return json({ error, ...extra }, status);
}

/** Typed errors become their status; unknown errors are logged and become 500. */
export async function handle(fn: () => Promise<Response>): Promise<Response> {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof ApiError) return errorJson(err.status, err.message);
    if (err instanceof z.ZodError) {
      const first = err.issues[0];
      return errorJson(422, first ? `${first.path.join(".") || "body"}: ${first.message}` : "Invalid input", {
        issues: err.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
      });
    }
    console.error("[yesly] unhandled error", err);
    return errorJson(500, "Something went wrong");
  }
}

export async function requireAdmin(req: NextRequest): Promise<void> {
  const cookie = req.cookies.get(SESSION_COOKIE)?.value;
  if (await verifySession(cookie)) return;
  const auth = req.headers.get("authorization");
  if (auth?.startsWith("Bearer ")) {
    // Only wrong passwords count against the budget; the right one is never throttled.
    const ip = clientIp(req.headers);
    if (await authLocked(ip)) throw new ApiError(429, "Too many failed attempts. Wait a few minutes.");
    if (passwordMatches(auth.slice(7))) return;
    await recordAuthFailure(ip);
  }
  throw new ApiError(401, "Not signed in");
}

export async function readJson(req: NextRequest, maxBytes = 16 * 1024): Promise<unknown> {
  const len = Number(req.headers.get("content-length") ?? 0);
  if (len > maxBytes) throw new ApiError(413, "Request too large");
  const text = await req.text();
  if (text.length > maxBytes) throw new ApiError(413, "Request too large");
  try {
    return JSON.parse(text || "{}");
  } catch {
    throw new ApiError(400, "Body must be JSON");
  }
}

export function uuidParam(v: string): string {
  const r = UuidSchema.safeParse(v);
  if (!r.success) throw new ApiError(404, "Not found");
  return r.data;
}
