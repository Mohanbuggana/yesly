export const MAX_IMAGE_BYTES = 4 * 1024 * 1024; // Vercel caps request bodies at 4.5 MB
export const MAX_HEADCOUNT = 20;
export const NOTIFY_FIRST_N = 10;
export const RATE_WINDOW_SECONDS = 600;
export const RATE_MAX_WRITES = 40;

export const THEMES = [
  "marigold",
  "rose",
  "indigo",
  "emerald",
  "midnight",
  "cream",
  "christmas",
  "diwali",
  "holiday",
  "birthday",
  "wedding",
  "halloween",
  "holi",
  "pooja",
  "aarti",
] as const;
export const STATUSES = ["draft", "live", "closed"] as const;
export const RESPONSES = ["yes", "no", "maybe"] as const;
export const IMAGE_MIMES = ["image/jpeg", "image/png", "image/webp", "image/gif"] as const;

export type Theme = (typeof THEMES)[number];
export type Status = (typeof STATUSES)[number];
export type RsvpResponse = (typeof RESPONSES)[number];
