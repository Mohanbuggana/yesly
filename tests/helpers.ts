import { NextRequest } from "next/server";
import { db } from "@/lib/db";

export async function resetDb() {
  await db().$executeRawUnsafe("TRUNCATE invitation_rsvps, invitations, rate_hits CASCADE");
}

export const ADMIN = { authorization: "Bearer test-password-123" };

let ipCounter = 0;
/** A fresh client IP per call unless one is given, so tests don't trip the rate limit. */
export function req(
  url: string,
  init: { method?: string; json?: unknown; body?: BodyInit; headers?: Record<string, string>; ip?: string } = {},
) {
  const headers: Record<string, string> = {
    "x-forwarded-for": init.ip ?? `10.0.${Math.floor(++ipCounter / 250)}.${ipCounter % 250}`,
    ...init.headers,
  };
  let body = init.body;
  if (init.json !== undefined) {
    body = JSON.stringify(init.json);
    headers["content-type"] = "application/json";
  }
  return new NextRequest(new URL(url, "http://localhost"), { method: init.method ?? "GET", headers, body });
}

export const params = <T extends Record<string, string>>(p: T) => ({ params: Promise.resolve(p) });

/** Smallest valid PNG, for byte-for-byte round trips. */
export const PNG_1PX = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64",
);

export function isoInDays(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}
