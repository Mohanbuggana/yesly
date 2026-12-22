import { describe, expect, it } from "vitest";
import { dbDateToIso, isoToDbDate, parseIsoDate, todayInZone, todayIso } from "@/lib/dates";
import { sniffMime } from "@/lib/image";
import { normalizePhone, toWhatsAppNumber } from "@/lib/phone";
import { SLUG_ALPHABET, isValidSlug, newSlug } from "@/lib/slug";
import { PNG_1PX } from "./helpers";

describe("slug", () => {
  it("is 10 chars from the restricted alphabet", () => {
    for (let i = 0; i < 500; i++) {
      const s = newSlug();
      expect(s).toHaveLength(10);
      expect(isValidSlug(s)).toBe(true);
    }
    expect(SLUG_ALPHABET).not.toMatch(/[01ilo]/);
    expect(isValidSlug("abcdefghi0")).toBe(false);
    expect(isValidSlug("ABCDEFGHJK")).toBe(false);
  });
});

describe("phone", () => {
  it("treats formatted and bare US numbers as the same", () => {
    expect(normalizePhone("+1 (469) 555-0101")).toBe("4695550101");
    expect(normalizePhone("4695550101")).toBe("4695550101");
    expect(normalizePhone("")).toBeNull();
    expect(normalizePhone(null)).toBeNull();
    expect(normalizePhone("+91 98480 22338")).toBe("919848022338");
  });
  it("builds WhatsApp numbers", () => {
    expect(toWhatsAppNumber("469-555-0101", "1")).toBe("+14695550101");
    expect(toWhatsAppNumber("+91 98480 22338", "1")).toBe("+919848022338");
    expect(toWhatsAppNumber("", "1")).toBeNull();
  });
});

describe("dates", () => {
  it("rejects impossible dates", () => {
    expect(parseIsoDate("2027-02-30")).toBeNull();
    expect(parseIsoDate("2027-1-5")).toBeNull();
    expect(parseIsoDate("2028-02-29")).toEqual({ y: 2028, m: 2, d: 29 });
  });
  it("round-trips a date column", () => {
    expect(dbDateToIso(isoToDbDate("2027-01-10"))).toBe("2027-01-10");
  });
  it("builds today by hand, in local time", () => {
    expect(todayIso(new Date(2027, 0, 10, 23, 30))).toBe("2027-01-10");
  });
  it("finds today in a business timezone", () => {
    // 03:00 UTC on Jan 11 is still the evening of Jan 10 in Texas.
    expect(todayInZone("America/Chicago", new Date(Date.UTC(2027, 0, 11, 3, 0)))).toBe("2027-01-10");
  });
});

describe("image sniffing", () => {
  it("trusts bytes, not names", () => {
    expect(sniffMime(PNG_1PX)).toBe("image/png");
    expect(sniffMime(Buffer.from([0xff, 0xd8, 0xff, 0xe0]))).toBe("image/jpeg");
    expect(sniffMime(Buffer.from("<svg></svg>"))).toBeNull();
  });
});
