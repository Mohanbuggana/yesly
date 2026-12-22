import { z } from "zod";
import { MAX_HEADCOUNT, RESPONSES, STATUSES, THEMES } from "@/lib/constants";
import { parseIsoDate } from "@/lib/dates";

const isoDate = z.string().refine((s) => parseIsoDate(s) !== null, "Use YYYY-MM-DD");

/** Optional text: trimmed, "" → null so a cleared field stores NULL. */
const text = (max: number) =>
  z
    .string()
    .max(max)
    .transform((s) => {
      const t = s.trim();
      return t.length ? t : null;
    });

const formBool = z.union([z.boolean(), z.enum(["true", "false", "on", "off", "1", "0"])]).transform((v) => {
  if (typeof v === "boolean") return v;
  return v === "true" || v === "on" || v === "1";
});

export const CreateInviteSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(255),
  hostName: text(255).optional(),
  hostPhone: text(32).optional(),
  eventDate: isoDate,
  eventTime: text(32).optional(),
  venue: text(255).optional(),
  address: text(2000).optional(),
  message: text(4000).optional(),
  theme: z.enum(THEMES).default("marigold"),
  allowMaybe: formBool.default(true),
  askHeadcount: formBool.default(true),
  rsvpDeadline: z
    .union([isoDate, z.literal("")])
    .optional()
    .transform((v) => (v ? v : null)),
  status: z.enum(STATUSES).default("live"),
});
export type CreateInviteInput = z.infer<typeof CreateInviteSchema>;

/**
 * Partial update. `null` is skipped on every column except rsvpDeadline, where
 * null is a real edit ("no deadline"). A stray {"venue": null} must not reach
 * the DB as a mystery 500.
 */
export const UpdateInviteSchema = z
  .object({
    title: z.string().trim().min(1).max(255).nullish(),
    hostName: text(255).nullish(),
    hostPhone: text(32).nullish(),
    eventDate: isoDate.nullish(),
    eventTime: text(32).nullish(),
    venue: text(255).nullish(),
    address: text(2000).nullish(),
    message: text(4000).nullish(),
    theme: z.enum(THEMES).nullish(),
    allowMaybe: z.boolean().nullish(),
    askHeadcount: z.boolean().nullish(),
    status: z.enum(STATUSES).nullish(),
    rsvpDeadline: z.union([isoDate, z.literal(""), z.null()]).optional(),
  })
  .strict();
export type UpdateInviteInput = z.infer<typeof UpdateInviteSchema>;

export const RsvpSchema = z.object({
  guestName: z
    .string()
    .transform((s) => s.trim().replace(/\s+/g, " "))
    .pipe(z.string().min(1, "Please tell us your name").max(255)),
  guestPhone: z.string().max(32).nullish(),
  response: z.enum(RESPONSES),
  headcount: z.number().int().min(0).max(MAX_HEADCOUNT, `At most ${MAX_HEADCOUNT}`).nullish(),
  note: text(1000).nullish(),
});
export type RsvpInput = z.infer<typeof RsvpSchema>;

export const LoginSchema = z.object({ password: z.string().min(1).max(512) });

export const UuidSchema = z.uuid();
