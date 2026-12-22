import { Prisma, type PrismaClient } from "@/generated/prisma/client";
import { MAX_HEADCOUNT, NOTIFY_FIRST_N, type RsvpResponse, type Status, type Theme } from "@/lib/constants";
import { dbDateToIso, isoToDbDate, todayInZone } from "@/lib/dates";
import { normalizePhone } from "@/lib/phone";
import { newSlug } from "@/lib/slug";
import type { CreateInviteInput, RsvpInput, UpdateInviteInput } from "@/lib/validation";

export type Counts = { yes: number; no: number; maybe: number; replies: number; attending: number };

export type InviteRow = Prisma.InvitationGetPayload<{ omit: { imageData: true } }>;

export type PublicInvite = {
  slug: string;
  hostName: string | null;
  title: string;
  eventDate: string;
  eventTime: string | null;
  venue: string | null;
  address: string | null;
  message: string | null;
  theme: Theme;
  hasImage: boolean;
  allowMaybe: boolean;
  askHeadcount: boolean;
  rsvpDeadline: string | null;
  status: "live" | "closed";
  counts: Counts;
};

export type AdminInvite = Omit<PublicInvite, "status"> & {
  id: string;
  hostPhone: string | null;
  status: Status;
  effectiveStatus: Status;
  createdAt: string;
};

export type AdminRsvp = {
  id: string;
  guestName: string;
  guestPhone: string | null;
  response: RsvpResponse;
  headcount: number;
  note: string | null;
  createdAt: string;
  updatedAt: string;
};

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

const OMIT_IMAGE = { imageData: true } as const;

/** A live invite whose deadline has passed reads as closed. */
export function effectiveStatus(
  inv: Pick<InviteRow, "status" | "rsvpDeadline">,
  timeZone: string,
  now = new Date(),
): Status {
  const status = inv.status as Status;
  if (status === "live" && inv.rsvpDeadline && dbDateToIso(inv.rsvpDeadline) < todayInZone(timeZone, now)) {
    return "closed";
  }
  return status;
}

/** Derived on every read. A stored counter is what silently goes wrong. */
export async function countsFor(prisma: PrismaClient, invitationIds: string[]): Promise<Map<string, Counts>> {
  const out = new Map<string, Counts>();
  for (const id of invitationIds) out.set(id, { yes: 0, no: 0, maybe: 0, replies: 0, attending: 0 });
  if (!invitationIds.length) return out;
  const rows = await prisma.$queryRaw<
    { invitation_id: string; yes: bigint; no: bigint; maybe: bigint; replies: bigint; attending: bigint | null }[]
  >`
    SELECT invitation_id,
           count(*) FILTER (WHERE response = 'yes')            AS yes,
           count(*) FILTER (WHERE response = 'no')             AS no,
           count(*) FILTER (WHERE response = 'maybe')          AS maybe,
           count(*)                                            AS replies,
           coalesce(sum(headcount) FILTER (WHERE response = 'yes'), 0) AS attending
    FROM invitation_rsvps
    WHERE invitation_id = ANY(${invitationIds}::uuid[])
    GROUP BY invitation_id`;
  for (const r of rows) {
    out.set(r.invitation_id, {
      yes: Number(r.yes),
      no: Number(r.no),
      maybe: Number(r.maybe),
      replies: Number(r.replies),
      attending: Number(r.attending ?? 0),
    });
  }
  return out;
}

function toAdmin(inv: InviteRow & { hasImage: boolean }, counts: Counts, timeZone: string): AdminInvite {
  return {
    id: inv.id,
    slug: inv.slug,
    hostName: inv.hostName,
    hostPhone: inv.hostPhone,
    title: inv.title,
    eventDate: dbDateToIso(inv.eventDate),
    eventTime: inv.eventTime,
    venue: inv.venue,
    address: inv.address,
    message: inv.message,
    theme: inv.theme as Theme,
    hasImage: inv.hasImage,
    allowMaybe: inv.allowMaybe,
    askHeadcount: inv.askHeadcount,
    rsvpDeadline: inv.rsvpDeadline ? dbDateToIso(inv.rsvpDeadline) : null,
    status: inv.status as Status,
    effectiveStatus: effectiveStatus(inv, timeZone),
    createdAt: inv.createdAt.toISOString(),
    counts,
  };
}

/** Same shape as the DB row, plus whether a photo exists, without pulling the bytes. */
async function withHasImage<T extends { id: string }>(
  prisma: PrismaClient,
  rows: T[],
): Promise<(T & { hasImage: boolean })[]> {
  if (!rows.length) return [];
  const ids = rows.map((r) => r.id);
  const withImg = await prisma.$queryRaw<{ id: string }[]>`
    SELECT id FROM invitations WHERE id = ANY(${ids}::uuid[]) AND image_data IS NOT NULL`;
  const set = new Set(withImg.map((r) => r.id));
  return rows.map((r) => ({ ...r, hasImage: set.has(r.id) }));
}

// ───────────────────────────── public ─────────────────────────────

/** Drafts are indistinguishable from a bad slug. */
async function findShareable(prisma: PrismaClient, slug: string): Promise<InviteRow> {
  const inv = await prisma.invitation.findUnique({ where: { slug }, omit: OMIT_IMAGE });
  if (!inv || inv.status === "draft") throw new ApiError(404, "Invitation not found");
  return inv;
}

export async function getPublicInvite(prisma: PrismaClient, slug: string, timeZone: string): Promise<PublicInvite> {
  const [inv] = await withHasImage(prisma, [await findShareable(prisma, slug)]);
  const counts = (await countsFor(prisma, [inv!.id])).get(inv!.id)!;
  const a = toAdmin(inv!, counts, timeZone);
  // Never leak host_phone or the guest list.
  return {
    slug: a.slug,
    hostName: a.hostName,
    title: a.title,
    eventDate: a.eventDate,
    eventTime: a.eventTime,
    venue: a.venue,
    address: a.address,
    message: a.message,
    theme: a.theme,
    hasImage: a.hasImage,
    allowMaybe: a.allowMaybe,
    askHeadcount: a.askHeadcount,
    rsvpDeadline: a.rsvpDeadline,
    status: a.effectiveStatus === "closed" ? "closed" : "live",
    counts: a.counts,
  };
}

export type PublicRsvp = {
  editToken: string;
  guestName: string;
  guestPhone: string | null;
  response: RsvpResponse;
  headcount: number;
  note: string | null;
};

/** Apply the host's settings: a "no" brings nobody; no headcount question means 1. */
export function resolveHeadcount(
  inv: Pick<InviteRow, "askHeadcount">,
  response: RsvpResponse,
  requested: number | null | undefined,
): number {
  if (response === "no") return 0;
  if (!inv.askHeadcount) return 1;
  const n = requested ?? 1;
  return Math.min(MAX_HEADCOUNT, Math.max(1, n));
}

function assertAccepting(inv: InviteRow, input: RsvpInput, timeZone: string) {
  if (effectiveStatus(inv, timeZone) !== "live") throw new ApiError(409, "Replies are closed for this invitation");
  if (input.response === "maybe" && !inv.allowMaybe) throw new ApiError(422, "Please answer yes or no");
}

function isUniqueViolation(err: unknown): boolean {
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2002") return true;
    const meta = JSON.stringify(err.meta ?? {});
    return err.code === "P2010" && meta.includes("23505");
  }
  return false;
}

export type RecordResult = { rsvp: PublicRsvp; created: boolean; replyNumber: number; invite: InviteRow };

/**
 * Insert keyed on (invitation, lower(name), phone). If that guest already
 * replied, the row is only updated when the caller presents the row's own
 * edit token (a retry of the same request). Otherwise 409: returning the
 * existing token to whoever typed the same name would let them read and
 * overwrite that guest's reply. The unique expression index settles the
 * same-millisecond race inside Postgres.
 */
export async function recordRsvp(
  prisma: PrismaClient,
  slug: string,
  input: RsvpInput,
  timeZone: string,
): Promise<RecordResult> {
  const inv = await findShareable(prisma, slug);
  assertAccepting(inv, input, timeZone);
  const phone = normalizePhone(input.guestPhone);
  const headcount = resolveHeadcount(inv, input.response, input.headcount);
  const note = input.note ?? null;

  const rows = await prisma.$queryRaw<
    {
      edit_token: string;
      guest_name: string;
      guest_phone: string | null;
      response: RsvpResponse;
      headcount: number;
      note: string | null;
      inserted: boolean;
    }[]
  >`
    INSERT INTO invitation_rsvps (invitation_id, guest_name, guest_phone, response, headcount, note, edit_token)
    VALUES (${inv.id}::uuid, ${input.guestName}, ${phone}, ${input.response}, ${headcount}, ${note},
            coalesce(${input.editToken ?? null}::uuid, gen_random_uuid()))
    ON CONFLICT (invitation_id, lower(guest_name), coalesce(guest_phone, ''))
    DO UPDATE SET guest_name = EXCLUDED.guest_name,
                  response   = EXCLUDED.response,
                  headcount  = EXCLUDED.headcount,
                  note       = EXCLUDED.note,
                  updated_at = now()
    WHERE invitation_rsvps.edit_token = EXCLUDED.edit_token
    RETURNING edit_token::text, guest_name, guest_phone, response, headcount, note, (xmax = 0) AS inserted`;
  const r = rows[0];
  if (!r) {
    throw new ApiError(409, "A reply under that name already exists. Open your original reply link to change it, or ask the host.");
  }
  const replyNumber = r.inserted ? await prisma.invitationRsvp.count({ where: { invitationId: inv.id } }) : 0;
  return {
    created: r.inserted,
    replyNumber,
    invite: inv,
    rsvp: {
      editToken: r.edit_token,
      guestName: r.guest_name,
      guestPhone: r.guest_phone,
      response: r.response,
      headcount: r.headcount,
      note: r.note,
    },
  };
}

export async function updateRsvpByToken(
  prisma: PrismaClient,
  slug: string,
  editToken: string,
  input: RsvpInput,
  timeZone: string,
): Promise<PublicRsvp> {
  const inv = await findShareable(prisma, slug);
  const existing = await prisma.invitationRsvp.findFirst({ where: { editToken, invitationId: inv.id } });
  if (!existing) throw new ApiError(404, "Reply not found");
  assertAccepting(inv, input, timeZone);
  try {
    const u = await prisma.invitationRsvp.update({
      where: { id: existing.id },
      data: {
        guestName: input.guestName,
        guestPhone: normalizePhone(input.guestPhone),
        response: input.response,
        headcount: resolveHeadcount(inv, input.response, input.headcount),
        note: input.note ?? null,
      },
    });
    return {
      editToken: u.editToken,
      guestName: u.guestName,
      guestPhone: u.guestPhone,
      response: u.response as RsvpResponse,
      headcount: u.headcount,
      note: u.note,
    };
  } catch (err) {
    if (isUniqueViolation(err)) throw new ApiError(409, "Someone with that name and phone already replied");
    throw err;
  }
}

export async function getRsvpByToken(prisma: PrismaClient, slug: string, editToken: string): Promise<PublicRsvp> {
  const inv = await findShareable(prisma, slug);
  const r = await prisma.invitationRsvp.findFirst({ where: { editToken, invitationId: inv.id } });
  if (!r) throw new ApiError(404, "Reply not found");
  return {
    editToken: r.editToken,
    guestName: r.guestName,
    guestPhone: r.guestPhone,
    response: r.response as RsvpResponse,
    headcount: r.headcount,
    note: r.note,
  };
}

export function shouldNotifyHost(result: RecordResult): boolean {
  return result.created && result.replyNumber > 0 && result.replyNumber <= NOTIFY_FIRST_N;
}

// ───────────────────────────── admin ─────────────────────────────

export async function listInvites(prisma: PrismaClient, timeZone: string): Promise<AdminInvite[]> {
  const rows = await prisma.invitation.findMany({ omit: OMIT_IMAGE, orderBy: [{ eventDate: "desc" }] });
  const withImg = await withHasImage(prisma, rows);
  const counts = await countsFor(
    prisma,
    rows.map((r) => r.id),
  );
  return withImg.map((r) => toAdmin(r, counts.get(r.id)!, timeZone));
}

const RESPONSE_ORDER: Record<string, number> = { yes: 0, maybe: 1, no: 2 };

export async function getAdminInvite(
  prisma: PrismaClient,
  id: string,
  timeZone: string,
): Promise<{ invite: AdminInvite; rsvps: AdminRsvp[] }> {
  const inv = await prisma.invitation.findUnique({ where: { id }, omit: OMIT_IMAGE });
  if (!inv) throw new ApiError(404, "Invitation not found");
  const [withImg] = await withHasImage(prisma, [inv]);
  const counts = (await countsFor(prisma, [id])).get(id)!;
  const rsvps = await prisma.invitationRsvp.findMany({ where: { invitationId: id }, orderBy: { createdAt: "asc" } });
  rsvps.sort((a, b) => (RESPONSE_ORDER[a.response] ?? 9) - (RESPONSE_ORDER[b.response] ?? 9));
  return {
    invite: toAdmin(withImg!, counts, timeZone),
    rsvps: rsvps.map((r) => ({
      id: r.id,
      guestName: r.guestName,
      guestPhone: r.guestPhone,
      response: r.response as RsvpResponse,
      headcount: r.headcount,
      note: r.note,
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
    })),
  };
}

export type ImageInput = { bytes: Buffer; mime: string; name: string } | null;

export async function createInvite(
  prisma: PrismaClient,
  input: CreateInviteInput,
  image: ImageInput,
): Promise<{ id: string; slug: string }> {
  const data = {
    title: input.title,
    hostName: input.hostName ?? null,
    hostPhone: input.hostPhone ?? null,
    eventDate: isoToDbDate(input.eventDate),
    eventTime: input.eventTime ?? null,
    venue: input.venue ?? null,
    address: input.address ?? null,
    message: input.message ?? null,
    theme: input.theme,
    allowMaybe: input.allowMaybe,
    askHeadcount: input.askHeadcount,
    rsvpDeadline: input.rsvpDeadline ? isoToDbDate(input.rsvpDeadline) : null,
    status: input.status,
    ...(image ? { imageData: new Uint8Array(image.bytes), imageMime: image.mime, imageName: image.name } : {}),
  };
  // A slug collision is ~1 in 10^14 per pair; retry rather than 500.
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const created = await prisma.invitation.create({
        data: { ...data, slug: newSlug() },
        select: { id: true, slug: true },
      });
      return created;
    } catch (err) {
      if (isUniqueViolation(err) && attempt < 4) continue;
      throw err;
    }
  }
  throw new ApiError(500, "Could not allocate a link, try again");
}

const DATE_COLUMNS = new Set(["eventDate"]);

export async function updateInvite(prisma: PrismaClient, id: string, input: UpdateInviteInput): Promise<void> {
  const data: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(input)) {
    if (k === "rsvpDeadline") continue;
    if (v === null || v === undefined) continue; // skip nulls on NOT NULL / unchanged columns
    data[k] = DATE_COLUMNS.has(k) ? isoToDbDate(v as string) : v;
  }
  if ("rsvpDeadline" in input && input.rsvpDeadline !== undefined) {
    data.rsvpDeadline = input.rsvpDeadline ? isoToDbDate(input.rsvpDeadline) : null;
  }
  if (data.eventDate !== undefined || data.rsvpDeadline instanceof Date) {
    const cur = await prisma.invitation.findUnique({ where: { id }, select: { eventDate: true, rsvpDeadline: true } });
    if (!cur) throw new ApiError(404, "Invitation not found");
    const eventDate = (data.eventDate as Date | undefined) ?? cur.eventDate;
    const deadline = "rsvpDeadline" in data ? (data.rsvpDeadline as Date | null) : cur.rsvpDeadline;
    if (deadline && deadline > eventDate) {
      throw new ApiError(422, "rsvpDeadline: Reply-by date must be on or before the event date");
    }
  }
  try {
    await prisma.invitation.update({ where: { id }, data });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2025") {
      throw new ApiError(404, "Invitation not found");
    }
    throw err;
  }
}

export async function setInviteImage(prisma: PrismaClient, id: string, image: ImageInput): Promise<void> {
  const res = await prisma.invitation.updateMany({
    where: { id },
    data: image
      ? { imageData: new Uint8Array(image.bytes), imageMime: image.mime, imageName: image.name }
      : { imageData: null, imageMime: null, imageName: null },
  });
  if (res.count === 0) throw new ApiError(404, "Invitation not found");
}

/** Relies on ON DELETE CASCADE in Postgres, not the ORM. */
export async function deleteInvite(prisma: PrismaClient, id: string): Promise<void> {
  const res = await prisma.invitation.deleteMany({ where: { id } });
  if (res.count === 0) throw new ApiError(404, "Invitation not found");
}

export async function deleteRsvp(prisma: PrismaClient, invitationId: string, rsvpId: string): Promise<void> {
  const res = await prisma.invitationRsvp.deleteMany({ where: { id: rsvpId, invitationId } });
  if (res.count === 0) throw new ApiError(404, "Reply not found");
}

/** Image bytes plus a content hash computed in Postgres, so a 304 never ships the bytes. */
export async function getImageEtag(
  prisma: PrismaClient,
  where: { slug: string } | { id: string },
): Promise<{ etag: string; mime: string } | null> {
  const rows =
    "slug" in where
      ? await prisma.$queryRaw<{ etag: string; mime: string; status: string }[]>`
          SELECT md5(image_data) AS etag, image_mime AS mime, status FROM invitations
          WHERE slug = ${where.slug} AND image_data IS NOT NULL`
      : await prisma.$queryRaw<{ etag: string; mime: string; status: string }[]>`
          SELECT md5(image_data) AS etag, image_mime AS mime, status FROM invitations
          WHERE id = ${where.id}::uuid AND image_data IS NOT NULL`;
  const r = rows[0];
  if (!r) return null;
  if ("slug" in where && r.status === "draft") return null;
  return { etag: `"${r.etag}"`, mime: r.mime };
}

export async function getImageBytes(prisma: PrismaClient, where: { slug: string } | { id: string }) {
  const inv = await prisma.invitation.findUnique({ where, select: { imageData: true } });
  return inv?.imageData ?? null;
}
