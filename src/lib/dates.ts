/**
 * Date-only values travel as "YYYY-MM-DD" strings. Never `new Date("2027-01-10")`
 * (parsed as UTC → the day before, west of Greenwich) and never `toISOString()`
 * for a local date (a Texas evening files under tomorrow).
 */

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function parseIsoDate(s: string): { y: number; m: number; d: number } | null {
  const m = ISO_DATE.exec(s);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const probe = new Date(y, mo - 1, d);
  if (probe.getFullYear() !== y || probe.getMonth() !== mo - 1 || probe.getDate() !== d) return null;
  return { y, m: mo, d };
}

/** Local midnight of an ISO date, built from parts. */
export function localDate(s: string): Date {
  const p = parseIsoDate(s);
  if (!p) throw new Error(`bad date: ${s}`);
  return new Date(p.y, p.m - 1, p.d);
}

/** Today's local date as YYYY-MM-DD, built by hand. */
export function todayIso(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Prisma returns a `@db.Date` column as a Date at UTC midnight. Read the UTC
 * parts back so the calendar date survives regardless of server timezone.
 */
export function dbDateToIso(d: Date): string {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** The inverse: an ISO date string to the UTC-midnight Date Prisma writes to a `date` column. */
export function isoToDbDate(s: string): Date {
  const p = parseIsoDate(s);
  if (!p) throw new Error(`bad date: ${s}`);
  return new Date(Date.UTC(p.y, p.m - 1, p.d));
}

export function formatLongDate(iso: string): string {
  return localDate(iso).toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

export function formatShortDate(iso: string): string {
  return localDate(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

/** Today's calendar date (YYYY-MM-DD) in an IANA zone — servers run in UTC. */
export function todayInZone(timeZone: string, now: Date = new Date()): string {
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}
