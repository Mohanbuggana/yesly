/**
 * `+1 (469) 555-0101` and `4695550101` are the same guest. Strip to digits,
 * drop a leading 1 from an 11-digit number. Returns null for empty input.
 */
export function normalizePhone(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let d = raw.replace(/\D/g, "");
  if (d.length === 11 && d.startsWith("1")) d = d.slice(1);
  return d.length ? d : null;
}

/** E.164-ish for the WhatsApp API: a 10-digit number gets the default country code. */
export function toWhatsAppNumber(raw: string | null | undefined, defaultCountryCode: string): string | null {
  if (!raw) return null;
  const hasPlus = raw.trim().startsWith("+");
  const d = raw.replace(/\D/g, "");
  if (!d) return null;
  if (hasPlus || d.length > 10) return `+${d}`;
  return `+${defaultCountryCode}${d}`;
}
