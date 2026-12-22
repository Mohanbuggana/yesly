import { describe, expect, it } from "vitest";
import { buildIcs, eventWindow, googleCalendarUrl, type CalendarInput } from "@/lib/calendar";

const base: CalendarInput = {
  title: "Aarav's Birthday",
  eventDate: "2027-03-05",
  eventTime: "6:30 PM",
  venue: "Community Hall",
  address: "12 Main St, Plano",
  message: "Cake; games,\nbring a gift",
  hostName: "The Sharmas",
};

describe("eventWindow", () => {
  it("makes a 2 hour timed event from a readable time", () => {
    expect(eventWindow("2027-03-05", "6:30 PM")).toEqual({ allDay: false, start: "20270305T183000", end: "20270305T203000" });
  });
  it("rolls past midnight into the next day", () => {
    expect(eventWindow("2027-12-31", "11:30 PM")).toEqual({ allDay: false, start: "20271231T233000", end: "20280101T013000" });
  });
  it("falls back to all-day when the time is missing or ambiguous", () => {
    expect(eventWindow("2027-02-28", null)).toEqual({ allDay: true, start: "20270228", end: "20270301" });
    expect(eventWindow("2027-03-05", "6:30")).toMatchObject({ allDay: true });
    expect(eventWindow("2027-03-05", "Evening")).toMatchObject({ allDay: true });
  });
  it("returns null for a bad date", () => {
    expect(eventWindow("nope", "6 PM")).toBeNull();
  });
});

describe("googleCalendarUrl", () => {
  it("encodes the event", () => {
    const u = new URL(googleCalendarUrl(base, "https://x.test/i/abc")!);
    expect(u.hostname).toBe("calendar.google.com");
    expect(u.searchParams.get("text")).toBe("Aarav's Birthday");
    expect(u.searchParams.get("dates")).toBe("20270305T183000/20270305T203000");
    expect(u.searchParams.get("location")).toBe("Community Hall, 12 Main St, Plano");
    expect(u.searchParams.get("details")).toContain("https://x.test/i/abc");
  });
});

describe("buildIcs", () => {
  const ics = buildIcs(base, "abc@yesly", "https://x.test/i/abc", new Date("2027-01-01T10:00:00Z"))!;
  it("is a CRLF calendar with the event fields", () => {
    expect(ics.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(ics).toContain("DTSTART:20270305T183000\r\n");
    expect(ics).toContain("DTSTAMP:20270101T100000Z\r\n");
    expect(ics).toContain("UID:abc@yesly\r\n");
  });
  it("escapes commas, semicolons and newlines", () => {
    expect(ics).toContain("LOCATION:Community Hall\\, 12 Main St\\, Plano");
    expect(ics.replace(/\r\n /g, "")).toContain("Cake\\; games\\,\\nbring a gift");
  });
  it("folds long lines at 75 octets without splitting characters", () => {
    const long = buildIcs({ ...base, title: "é".repeat(100) }, "u", null)!;
    for (const line of long.split("\r\n")) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    expect(long.replace(/\r\n /g, "")).toContain(`SUMMARY:${"é".repeat(100)}`);
  });
  it("uses date values for all-day events", () => {
    const d = buildIcs({ ...base, eventTime: null }, "u", null)!;
    expect(d).toContain("DTSTART;VALUE=DATE:20270305");
    expect(d).toContain("DTEND;VALUE=DATE:20270306");
  });
});
