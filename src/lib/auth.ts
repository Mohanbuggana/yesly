import { createHash, timingSafeEqual } from "node:crypto";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { env } from "@/lib/env";

export const SESSION_COOKIE = "yesly_admin";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30;

/**
 * Signing key: AUTH_SECRET if set, else derived from ADMIN_PASSWORD so a
 * one-click deploy needs one secret. Changing the password logs everyone out.
 */
function key(): Uint8Array {
  const e = env();
  const material = e.AUTH_SECRET ?? `yesly:${e.ADMIN_PASSWORD}`;
  return new Uint8Array(createHash("sha256").update(material).digest());
}

export function passwordMatches(candidate: string): boolean {
  const a = createHash("sha256").update(candidate).digest();
  const b = createHash("sha256").update(env().ADMIN_PASSWORD).digest();
  return timingSafeEqual(a, b);
}

export async function issueSession(): Promise<{ token: string; maxAge: number }> {
  const token = await new SignJWT({ role: "admin" })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(key());
  return { token, maxAge: SESSION_TTL_SECONDS };
}

export async function verifySession(token: string | undefined): Promise<boolean> {
  if (!token) return false;
  try {
    const { payload } = await jwtVerify(token, key(), { algorithms: ["HS256"] });
    return payload.role === "admin";
  } catch {
    return false; // expired / tampered: not an error, just not logged in
  }
}

export async function isAdmin(): Promise<boolean> {
  const jar = await cookies();
  return verifySession(jar.get(SESSION_COOKIE)?.value);
}
