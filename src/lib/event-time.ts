import { localDate, parseIsoDate } from "@/lib/dates";

/**
 * `event_time` is free text printed verbatim on the card. To count down to the
 * second we read a clock time back out of it with a regex — Date.parse gives
 * up on "6: 30 PM". A bare "6:30" is refused: breakfast or dinner?
 */

export type ClockTime = { h: number; m: number };

const TOKEN =
  /(?<![\d:.])(\d{1,2})(?:\s*[:.]\s*(\d{2}))?(?![\d])(?:\s*([ap])\.?\s*m(?![a-z])\.?)?/gi;
const RANGE_SEP = /^\s*(?:-|–|—|to|till|until)\s*/i;

type Token = { h: number; m: number | null; mer: "a" | "p" | null; end: number };

function readToken(src: string, from: number): Token | null {
  TOKEN.lastIndex = from;
  const t = TOKEN.exec(src);
  if (!t) return null;
  return {
    h: Number(t[1]),
    m: t[2] !== undefined ? Number(t[2]) : null,
    mer: t[3] ? (t[3].toLowerCase() as "a" | "p") : null,
    end: TOKEN.lastIndex,
  };
}

function to24(h: number, mer: "a" | "p"): number {
  if (h === 12) return mer === "a" ? 0 : 12; // 12 AM = 00:00, 12 PM = noon
  return mer === "p" ? h + 12 : h;
}

export function parseEventTime(raw: string | null | undefined): ClockTime | null {
  if (!raw) return null;
  const src = raw.normalize("NFKC");
  let pos = 0;
  for (;;) {
    const tok = readToken(src, pos);
    if (!tok) return null;
    pos = tok.end;
    const m = tok.m ?? 0;
    if (m > 59) continue;

    if (tok.mer) {
      if (tok.h < 1 || tok.h > 12) continue;
      return { h: to24(tok.h, tok.mer), m };
    }

    // "6:30 - 9:00 PM" / "6 to 9 pm": the start borrows the end's meridiem.
    const rest = src.slice(tok.end);
    const sep = RANGE_SEP.exec(rest);
    if (sep && tok.h >= 1 && tok.h <= 12) {
      const next = readToken(src, tok.end + sep[0].length);
      if (next && next.mer && next.end - (tok.end + sep[0].length) <= 12 && next.h >= 1 && next.h <= 12) {
        let mer = next.mer;
        // "11 - 2 PM" starts in the morning.
        if (next.h !== 12 && tok.h !== 12 && tok.h > next.h) mer = mer === "p" ? "a" : "p";
        return { h: to24(tok.h, mer), m };
      }
    }

    if (tok.m !== null) {
      // Unambiguous 24-hour clock.
      if ((tok.h >= 13 && tok.h <= 23) || tok.h === 0) return { h: tok.h, m };
      // "6:30" with no am/pm: refuse rather than be twelve hours out.
      return null;
    }
    // A bare number ("Hall 7", "25th") is not a time; keep scanning.
  }
}

export type Countdown =
  | { kind: "ticking"; target: number }
  | { kind: "now" }
  | { kind: "days"; label: string }
  | null;

/** Decide what the countdown box shows. Recomputed from the clock on every tick. */
export function countdownState(eventDateIso: string, eventTime: string | null, now: Date): Countdown {
  if (!parseIsoDate(eventDateIso)) return null;
  const day = localDate(eventDateIso);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const dayDiff = Math.round((day.getTime() - today.getTime()) / 86_400_000);
  if (dayDiff < 0) return null;

  const clock = parseEventTime(eventTime);
  if (clock) {
    const target = new Date(day.getFullYear(), day.getMonth(), day.getDate(), clock.h, clock.m).getTime();
    if (target > now.getTime()) return { kind: "ticking", target };
    return dayDiff === 0 ? { kind: "now" } : null;
  }
  if (dayDiff === 0) return { kind: "days", label: "Today" };
  if (dayDiff === 1) return { kind: "days", label: "Tomorrow" };
  return { kind: "days", label: `${dayDiff} days to go` };
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** "1 day 2 hrs 10 mins 25 secs" — units start at the first non-zero one. */
export function formatRemaining(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(total / 86400);
  const h = Math.floor((total % 86400) / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const parts: string[] = [];
  if (d) parts.push(plural(d, "day", "days"));
  if (d || h) parts.push(plural(h, "hr", "hrs"));
  if (d || h || m) parts.push(plural(m, "min", "mins"));
  parts.push(plural(s, "sec", "secs"));
  return parts.join(" ");
}
