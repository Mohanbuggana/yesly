import { parseIsoDate } from "@/lib/dates";
import { parseEventTime } from "@/lib/event-time";

/** The free-text time field has no end time, so a timed event gets a fixed length. */
export const DEFAULT_DURATION_HOURS = 2;

export type CalendarInput = {
  title: string;
  eventDate: string; // YYYY-MM-DD
  eventTime: string | null; // free text, e.g. "6:30 PM"
  venue: string | null;
  address: string | null;
  message: string | null;
  hostName: string | null;
};

export type CalendarEvent =
  | { allDay: true; start: string; end: string } // YYYYMMDD, end is exclusive
  | { allDay: false; start: string; end: string }; // YYYYMMDDTHHMMSS, floating local time

const pad = (n: number) => String(n).padStart(2, "0");
const ymd = (d: Date) => `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}`;
const hms = (d: Date) => `${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}00`;

/**
 * When the event starts and ends. A time the countdown can read (`6:30 PM`)
 * gives a timed event in the viewer's local time; anything else becomes an
 * all-day event rather than a guess. UTC arithmetic keeps DST out of the sums.
 */
export function eventWindow(eventDate: string, eventTime: string | null): CalendarEvent | null {
  const p = parseIsoDate(eventDate);
  if (!p) return null;
  const clock = parseEventTime(eventTime);
  if (!clock) {
    const next = new Date(Date.UTC(p.y, p.m - 1, p.d + 1));
    return { allDay: true, start: ymd(new Date(Date.UTC(p.y, p.m - 1, p.d))), end: ymd(next) };
  }
  const start = new Date(Date.UTC(p.y, p.m - 1, p.d, clock.h, clock.m));
  const end = new Date(Date.UTC(p.y, p.m - 1, p.d, clock.h + DEFAULT_DURATION_HOURS, clock.m));
  return { allDay: false, start: `${ymd(start)}T${hms(start)}`, end: `${ymd(end)}T${hms(end)}` };
}

function location(i: CalendarInput): string {
  return [i.venue, i.address].filter(Boolean).join(", ");
}

function details(i: CalendarInput, url: string | null): string {
  return [i.hostName ? `Hosted by ${i.hostName}` : null, i.message, url ? `Reply here: ${url}` : null]
    .filter(Boolean)
    .join("\n\n");
}

export function googleCalendarUrl(i: CalendarInput, url: string | null): string | null {
  const w = eventWindow(i.eventDate, i.eventTime);
  if (!w) return null;
  const q = new URLSearchParams({
    action: "TEMPLATE",
    text: i.title,
    dates: `${w.start}/${w.end}`,
    details: details(i, url),
    location: location(i),
  });
  return `https://calendar.google.com/calendar/render?${q.toString()}`;
}

/** RFC 5545 TEXT escaping. */
function esc(s: string): string {
  return s.replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/;/g, "\\;").replace(/,/g, "\\,");
}

/** Lines over 75 octets are folded with CRLF + space; never split a UTF-8 character. */
function fold(line: string): string {
  const enc = new TextEncoder();
  if (enc.encode(line).length <= 75) return line;
  const out: string[] = [];
  let cur = "";
  let bytes = 0;
  for (const ch of line) {
    const n = enc.encode(ch).length;
    const limit = out.length === 0 ? 75 : 74; // continuation lines start with a space
    if (bytes + n > limit) {
      out.push(cur);
      cur = "";
      bytes = 0;
    }
    cur += ch;
    bytes += n;
  }
  out.push(cur);
  return out.join("\r\n ");
}

export function buildIcs(i: CalendarInput, uid: string, url: string | null, now: Date = new Date()): string | null {
  const w = eventWindow(i.eventDate, i.eventTime);
  if (!w) return null;
  const stamp = `${ymd(now)}T${hms(now)}Z`;
  const when = w.allDay
    ? [`DTSTART;VALUE=DATE:${w.start}`, `DTEND;VALUE=DATE:${w.end}`]
    : [`DTSTART:${w.start}`, `DTEND:${w.end}`];
  const loc = location(i);
  const desc = details(i, url);
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Yesly//Invitation//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${uid}`,
    `DTSTAMP:${stamp}`,
    ...when,
    `SUMMARY:${esc(i.title)}`,
    ...(loc ? [`LOCATION:${esc(loc)}`] : []),
    ...(desc ? [`DESCRIPTION:${esc(desc)}`] : []),
    ...(url ? [`URL:${url}`] : []),
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return lines.map(fold).join("\r\n") + "\r\n";
}
