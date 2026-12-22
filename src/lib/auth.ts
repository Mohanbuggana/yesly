import { createHash, scryptSync, timingSafeEqual } from "node:crypto";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { env } from "@/lib/env";

export const SESSION_COOKIE = "yesly_admin";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7;

/**
 * Signing key: AUTH_SECRET if set, else derived from ADMIN_PASSWORD so a
 * one-click deploy needs one secret. Changing either one logs everyone out
 * (that is also how you revoke sessions).
 *
 * The password fallback goes through scrypt: anyone holding a session cookie
 * could otherwise guess a weak password offline at hash speed. A long random
 * AUTH_SECRET removes that risk, so production warns when it is missing.
 */
let cachedKey: { material: string; key: Uint8Array } | undefined;
let warned = false;

function key(): Uint8Array {
  const e = env();
  const material = e.AUTH_SECRET ?? `yesly:${e.ADMIN_PASSWORD}`;
  if (cachedKey?.material === material) return cachedKey.key;
  if (!warned && process.env.NODE_ENV === "production" && (!e.AUTH_SECRET || e.AUTH_SECRET.length < 32)) {
    warned = true;
    console.warn("[yesly] set AUTH_SECRET to a random string of 32+ characters (e.g. `openssl rand -base64 32`).");
  }
  const derived = e.AUTH_SECRET
    ? new Uint8Array(createHash("sha256").update(material).digest())
    : new Uint8Array(scryptSync(material, "yesly-session-v1", 32));
  cachedKey = { material, key: derived };
  return derived;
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
