import { db } from "@/lib/db";
import { RATE_MAX_WRITES, RATE_WINDOW_SECONDS } from "@/lib/constants";

/**
 * Fixed-window per-IP counter in Postgres, shared by every serverless
 * instance. Sized to stop a script, not a party on one WiFi.
 */
export async function hitRateLimit(
  key: string,
  max = RATE_MAX_WRITES,
  windowSeconds = RATE_WINDOW_SECONDS,
): Promise<boolean> {
  const bucketMs = Math.floor(Date.now() / (windowSeconds * 1000)) * windowSeconds * 1000;
  const bucket = new Date(bucketMs);
  const rows = await db().$queryRaw<{ count: number }[]>`
    INSERT INTO rate_hits (key, bucket, count) VALUES (${key.slice(0, 128)}, ${bucket}, 1)
    ON CONFLICT (key, bucket) DO UPDATE SET count = rate_hits.count + 1
    RETURNING count`;
  // Opportunistic cleanup; ~1% of writes, never blocks on failure.
  if (Math.random() < 0.01) {
    db()
      .$executeRaw`DELETE FROM rate_hits WHERE bucket < ${new Date(bucketMs - windowSeconds * 1000)}`
      .catch((err: unknown) => console.error("[yesly] rate_hits cleanup failed", err));
  }
  return (rows[0]?.count ?? 0) > max;
}

export function clientIp(headers: Headers): string {
  const fwd = headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0]!.trim();
  return headers.get("x-real-ip") ?? "unknown";
}
