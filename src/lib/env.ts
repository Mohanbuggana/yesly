import { z } from "zod";

const optionalUrl = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v ? v : undefined))
  .pipe(z.url().optional());

const optionalString = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v ? v : undefined));

const EnvSchema = z.object({
  DATABASE_URL: z.string().min(1, "DATABASE_URL (or POSTGRES_URL) is required"),
  ADMIN_PASSWORD: z.string().min(8, "ADMIN_PASSWORD must be at least 8 characters"),
  AUTH_SECRET: optionalString,
  SITE_NAME: z.string().trim().default("Yesly"),
  INSTAGRAM_URL: optionalUrl,
  FACEBOOK_URL: optionalUrl,
  WEBSITE_URL: optionalUrl,
  WHATSAPP_TOKEN: optionalString,
  WHATSAPP_PHONE_NUMBER_ID: optionalString,
  WHATSAPP_TEMPLATE: optionalString,
  WHATSAPP_TEMPLATE_LANG: z.string().trim().default("en_US"),
  WHATSAPP_API_VERSION: z.string().trim().default("v27.0"),
  /** IANA zone the business runs in; decides when an RSVP deadline has passed. */
  APP_TIMEZONE: z
    .string()
    .trim()
    .default("UTC")
    .refine((tz) => {
      try {
        new Intl.DateTimeFormat("en-US", { timeZone: tz });
        return true;
      } catch {
        return false;
      }
    }, "APP_TIMEZONE must be an IANA zone like America/Chicago"),
  DEFAULT_COUNTRY_CODE: z.string().regex(/^\d{1,3}$/).default("1"),
  CRON_SECRET: optionalString,
  /** Reverse proxies in front of the app (self-hosting). Used to pick the client IP from x-forwarded-for. */
  TRUSTED_PROXY_HOPS: z.coerce.number().int().min(0).max(10).default(1),
});

export type Env = z.infer<typeof EnvSchema>;

let cached: Env | undefined;

/**
 * Parsed once per server instance. Lazy rather than at import time so that
 * `next build` (and a Docker image build) works without runtime secrets.
 */
export function env(): Env {
  if (cached) return cached;
  const parsed = EnvSchema.safeParse({
    ...process.env,
    DATABASE_URL: process.env.DATABASE_URL ?? process.env.POSTGRES_URL,
  });
  if (!parsed.success) {
    const msg = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    console.error(`[yesly] invalid environment: ${msg}`);
    throw new Error(`Invalid environment: ${msg}`);
  }
  cached = parsed.data;
  return cached;
}

export function whatsappEnabled(): boolean {
  const e = env();
  return Boolean(e.WHATSAPP_TOKEN && e.WHATSAPP_PHONE_NUMBER_ID);
}
