import { db } from "@/lib/db";
import { RATE_MAX_WRITES, RATE_WINDOW_SECONDS } from "@/lib/constants";
import { env } from "@/lib/env";

/** Failed admin-password attempts allowed per client IP, and across all clients, per window. */
export const AUTH_FAIL_MAX_PER_IP = 10;
export const AUTH_FAIL_MAX_GLOBAL = 100;

function bucketStart(windowSeconds: number): Date {
  return new Date(Math.floor(Date.now() / (windowSeconds * 1000)) * windowSeconds * 1000);
}

/**
 * Fixed-window per-IP counter in Postgres, shared by every serverless
 * instance. Sized to stop a script, not a party on one WiFi.
 */
export async function hitRateLimit(
  key: string,
  max = RATE_MAX_WRITES,
  windowSeconds = RATE_WINDOW_SECONDS,
): Promise<boolean> {
  const bucket = bucketStart(windowSeconds);
  const rows = await db().$queryRaw<{ count: number }[]>`
    INSERT INTO rate_hits (key, bucket, count) VALUES (${key.slice(0, 128)}, ${bucket}, 1)
    ON CONFLICT (key, bucket) DO UPDATE SET count = rate_hits.count + 1
    RETURNING count`;
  // Opportunistic cleanup; ~1% of writes, never blocks on failure. The daily
  // cron also purges old rows, so an idle site doesn't keep them forever.
  if (Math.random() < 0.01) {
    db()
      .$executeRaw`DELETE FROM rate_hits WHERE bucket < ${new Date(bucket.getTime() - windowSeconds * 1000)}`
      .catch((err: unknown) => console.error("[yesly] rate_hits cleanup failed", err));
  }
  return (rows[0]?.count ?? 0) > max;
}

/** Read a counter without incrementing it. */
async function currentCount(key: string, windowSeconds: number): Promise<number> {
  const rows = await db().$queryRaw<{ count: number }[]>`
    SELECT count FROM rate_hits WHERE key = ${key.slice(0, 128)} AND bucket = ${bucketStart(windowSeconds)}`;
  return rows[0]?.count ?? 0;
}

/** True once this IP, or all clients together, have used up their failed-login budget. */
export async function authLocked(ip: string): Promise<boolean> {
  const [perIp, global] = await Promise.all([
    currentCount(`authfail:${ip}`, RATE_WINDOW_SECONDS),
    currentCount("authfail:*", RATE_WINDOW_SECONDS),
  ]);
  return perIp >= AUTH_FAIL_MAX_PER_IP || global >= AUTH_FAIL_MAX_GLOBAL;
}

/**
 * Count a wrong password. Only failures count, so a script using the correct
 * password is never throttled. The global counter caps guessing even when a
 * client spoofs its IP.
 */
export async function recordAuthFailure(ip: string): Promise<void> {
  await Promise.all([
    hitRateLimit(`authfail:${ip}`, AUTH_FAIL_MAX_PER_IP),
    hitRateLimit("authfail:*", AUTH_FAIL_MAX_GLOBAL),
  ]);
}

/** Delete counters from windows that are over. Called by the daily cron. */
export async function purgeRateHits(): Promise<number> {
  return db().$executeRaw`DELETE FROM rate_hits WHERE bucket < ${new Date(Date.now() - 24 * 3600 * 1000)}`;
}

/**
 * Client address for rate limiting. `x-forwarded-for` is only trustworthy for
 * the entries your own proxies appended, so:
 *  - on Vercel the platform sets it, and the first entry is the client;
 *  - elsewhere we take the entry TRUSTED_PROXY_HOPS from the right (default 1:
 *    one reverse proxy in front). 0 means "no proxy": headers are ignored.
 */
export function clientIp(headers: Headers): string {
  const fwd = headers.get("x-forwarded-for");
  if (!fwd) return "unknown";
  const parts = fwd.split(",").map((p) => p.trim()).filter(Boolean);
  if (!parts.length) return "unknown";
  if (process.env.VERCEL) return headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() || parts[0]!;
  const hops = env().TRUSTED_PROXY_HOPS;
  if (hops === 0) return "unknown";
  return parts[Math.max(0, parts.length - hops)]!;
}
