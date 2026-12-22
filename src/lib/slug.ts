import { randomInt } from "node:crypto";

/** No 0 O 1 I l: links get read aloud and retyped off a screen. */
export const SLUG_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";
export const SLUG_LENGTH = 10; // 31^10 ≈ 2^49.5

export function newSlug(): string {
  let out = "";
  for (let i = 0; i < SLUG_LENGTH; i++) out += SLUG_ALPHABET[randomInt(SLUG_ALPHABET.length)];
  return out;
}

const SLUG_RE = new RegExp(`^[${SLUG_ALPHABET}]{${SLUG_LENGTH}}$`);

export function isValidSlug(s: string): boolean {
  return SLUG_RE.test(s);
}
