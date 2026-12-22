import { beforeEach, describe, expect, it } from "vitest";
import { GET as adminGetInvite, PUT as adminPutInvite, DELETE as adminDeleteInvite } from "@/app/api/admin/invites/[id]/route";
import { PUT as adminPutImage, DELETE as adminDeleteImage } from "@/app/api/admin/invites/[id]/image/route";
import { DELETE as adminDeleteRsvp } from "@/app/api/admin/invites/[id]/rsvps/[rsvpId]/route";
import { GET as adminList, POST as adminCreate } from "@/app/api/admin/invites/route";
import { POST as login } from "@/app/api/admin/login/route";
import { GET as publicImage } from "@/app/api/invites/[slug]/image/route";
import { GET as publicGet } from "@/app/api/invites/[slug]/route";
import { POST as rsvpPost } from "@/app/api/invites/[slug]/rsvp/route";
import { GET as rsvpGet, PUT as rsvpPut } from "@/app/api/invites/[slug]/rsvp/[token]/route";
import { MAX_IMAGE_BYTES, RATE_MAX_WRITES } from "@/lib/constants";
import { db } from "@/lib/db";
import { SLUG_ALPHABET } from "@/lib/slug";
import { ADMIN, PNG_1PX, isoInDays, params, req, resetDb } from "./helpers";

type Created = { id: string; slug: string };

async function createInvite(fields: Record<string, string> = {}, image?: Buffer): Promise<Created> {
  const fd = new FormData();
  const all = {
    title: "Aarav's Birthday",
    hostName: "The Sharmas",
    hostPhone: "+1 469 555 0199",
    eventDate: isoInDays(10),
    eventTime: "6:30 PM",
    venue: "Community Hall",
    theme: "rose",
    ...fields,
  };
  for (const [k, v] of Object.entries(all)) fd.append(k, v);
  if (image) fd.append("image", new File([new Uint8Array(image)], "p.png", { type: "image/png" }));
  const res = await adminCreate(req("/api/admin/invites", { method: "POST", body: fd, headers: ADMIN }));
  expect(res.status).toBe(201);
  return (await res.json()) as Created;
}

async function publicInvite(slug: string) {
  return publicGet(req(`/api/invites/${slug}`), params({ slug }));
}

async function reply(slug: string, body: Record<string, unknown>, ip?: string) {
  return rsvpPost(req(`/api/invites/${slug}/rsvp`, { method: "POST", json: body, ip }), params({ slug }));
}

async function adminDetail(id: string) {
  const res = await adminGetInvite(req(`/api/admin/invites/${id}`, { headers: ADMIN }), params({ id }));
  expect(res.status).toBe(200);
  return (await res.json()) as {
    invite: { slug: string; status: string; effectiveStatus: string; counts: Record<string, number>; title: string };
    rsvps: { id: string; guestName: string; response: string; headcount: number }[];
  };
}

async function update(id: string, body: Record<string, unknown>) {
  return adminPutInvite(req(`/api/admin/invites/${id}`, { method: "PUT", json: body, headers: ADMIN }), params({ id }));
}

beforeEach(resetDb);

describe("admin auth", () => {
  it("rejects requests without a session", async () => {
    const res = await adminList(req("/api/admin/invites"));
    expect(res.status).toBe(401);
  });
  it("logs in with the password and sets an httpOnly cookie", async () => {
    const bad = await login(req("/api/admin/login", { method: "POST", json: { password: "nope" } }));
    expect(bad.status).toBe(401);
    const ok = await login(req("/api/admin/login", { method: "POST", json: { password: "test-password-123" } }));
    expect(ok.status).toBe(200);
    expect(ok.headers.get("set-cookie")).toMatch(/yesly_admin=.+HttpOnly/i);
  });
});

describe("invitations", () => {
  it("slug is 10 chars from the restricted alphabet; counts start at zero", async () => {
    const { slug, id } = await createInvite();
    expect(slug).toMatch(new RegExp(`^[${SLUG_ALPHABET}]{10}$`));
    const d = await adminDetail(id);
    expect(d.invite.counts).toEqual({ yes: 0, no: 0, maybe: 0, replies: 0, attending: 0 });
  });

  it("public read hides host_phone and the guest list", async () => {
    const { slug } = await createInvite();
    await reply(slug, { guestName: "Priya", guestPhone: "4695550101", response: "yes", headcount: 3 });
    const res = await publicInvite(slug);
    const text = await res.text();
    expect(res.status).toBe(200);
    expect(text).not.toContain("555");
    expect(text).not.toContain("Priya");
    expect(text).not.toMatch(/hostPhone|rsvps|guestName/);
    expect(JSON.parse(text).counts).toMatchObject({ yes: 1, attending: 3 });
  });

  it("a draft reads as a dead link; a closed invite opens but refuses replies", async () => {
    const { slug, id } = await createInvite({ status: "draft" });
    expect((await publicInvite(slug)).status).toBe(404);
    expect((await publicInvite("zzzzzzzzzz")).status).toBe(404);
    expect((await reply(slug, { guestName: "A", response: "yes" })).status).toBe(404);

    await update(id, { status: "closed" });
    const open = await publicInvite(slug);
    expect(open.status).toBe(200);
    expect((await open.json()).status).toBe("closed");
    expect((await reply(slug, { guestName: "A", response: "yes" })).status).toBe(409);
  });

  it("a past deadline reads as closed", async () => {
    const { slug, id } = await createInvite({ rsvpDeadline: isoInDays(-2) });
    expect((await (await publicInvite(slug)).json()).status).toBe("closed");
    expect((await reply(slug, { guestName: "Late", response: "yes" })).status).toBe(409);
    expect((await adminDetail(id)).invite.effectiveStatus).toBe("closed");
    // Clearing the deadline (null is a real edit) reopens it.
    expect((await update(id, { rsvpDeadline: null })).status).toBe(200);
    expect((await reply(slug, { guestName: "Late", response: "yes" })).status).toBe(201);
  });

  it("an edit keeps the slug and every reply; nulls on NOT NULL columns are skipped", async () => {
    const { slug, id } = await createInvite();
    await reply(slug, { guestName: "Priya", response: "yes", headcount: 2 });
    const res = await update(id, { title: "Aarav turns 5", venue: null, theme: null, eventTime: "7 PM" });
    expect(res.status).toBe(200);
    const d = await adminDetail(id);
    expect(d.invite.slug).toBe(slug);
    expect(d.invite.title).toBe("Aarav turns 5");
    expect(d.rsvps).toHaveLength(1);
    // {"title": null} must not reach the DB as a 500
    expect((await update(id, { title: null })).status).toBe(200);
    expect((await update(id, { bogus: 1 })).status).toBe(422);
  });

  it("deleting an invite takes its replies with it", async () => {
    const { slug, id } = await createInvite();
    await reply(slug, { guestName: "Priya", response: "yes" });
    await reply(slug, { guestName: "Ravi", response: "no" });
    const res = await adminDeleteInvite(req(`/api/admin/invites/${id}`, { method: "DELETE", headers: ADMIN }), params({ id }));
    expect(res.status).toBe(204);
    expect(await db().invitationRsvp.count()).toBe(0);
  });
});

describe("replies", () => {
  it("a no brings nobody — headcount forced to 0", async () => {
    const { slug } = await createInvite();
    const res = await reply(slug, { guestName: "Ravi", response: "no", headcount: 5 });
    expect(res.status).toBe(201);
    expect((await res.json()).headcount).toBe(0);
  });

  it("the same guest replying twice with their token updates and keeps the same edit_token", async () => {
    const { slug, id } = await createInvite();
    const first = await (await reply(slug, { guestName: "Priya Patel", guestPhone: "+1 (469) 555-0101", response: "maybe" })).json();
    const again = await reply(slug, { guestName: "  priya   patel ", guestPhone: "4695550101", response: "yes", headcount: 4, editToken: first.editToken });
    expect(again.status).toBe(200);
    const second = await again.json();
    expect(second.editToken).toBe(first.editToken);
    const d = await adminDetail(id);
    expect(d.rsvps).toHaveLength(1);
    expect(d.invite.counts).toMatchObject({ yes: 1, maybe: 0, attending: 4 });
  });

  it("a reply under an existing guest's name without their token is refused and leaks nothing", async () => {
    const { slug, id } = await createInvite();
    const mine = await (await reply(slug, { guestName: "Priya", response: "yes", headcount: 3 })).json();
    const thief = await reply(slug, { guestName: "priya", response: "no" });
    expect(thief.status).toBe(409);
    expect(JSON.stringify(await thief.json())).not.toContain(mine.editToken);
    const d = await adminDetail(id);
    expect(d.rsvps).toHaveLength(1);
    expect(d.rsvps[0]).toMatchObject({ response: "yes", headcount: 3 });
  });
  it("a client-chosen token makes a retry idempotent; two simultaneous taps collapse to one row", async () => {
    const { slug } = await createInvite();
    const editToken = "7d1c6f0e-5b0a-4c1e-9a53-0d6f2f4b8a11";
    const body = { guestName: "Double Tap", guestPhone: "4695550111", response: "yes", headcount: 2, editToken };
    const results = await Promise.all(Array.from({ length: 8 }, () => reply(slug, body)));
    expect(results.every((r) => r.status === 200 || r.status === 201)).toBe(true);
    expect(results.filter((r) => r.status === 201)).toHaveLength(1);
    const tokens = new Set(await Promise.all(results.map(async (r) => (await r.json()).editToken)));
    expect([...tokens]).toEqual([editToken]);
    expect(await db().invitationRsvp.count()).toBe(1);
  });
  it("a guest can edit by token; a bad token 404s", async () => {
    const { slug, id } = await createInvite();
    const { editToken } = await (await reply(slug, { guestName: "Priya", response: "yes", headcount: 2 })).json();
    const got = await rsvpGet(req(`/api/invites/${slug}/rsvp/${editToken}`), params({ slug, token: editToken }));
    expect((await got.json()).guestName).toBe("Priya");

    const put = await rsvpPut(
      req(`/api/invites/${slug}/rsvp/${editToken}`, { method: "PUT", json: { guestName: "Priya", response: "no" } }),
      params({ slug, token: editToken }),
    );
    expect(put.status).toBe(200);
    expect((await put.json()).headcount).toBe(0);
    expect((await adminDetail(id)).invite.counts).toMatchObject({ yes: 0, no: 1 });

    const bad = "00000000-0000-4000-8000-000000000000";
    const r404 = await rsvpPut(
      req(`/api/invites/${slug}/rsvp/${bad}`, { method: "PUT", json: { guestName: "X", response: "yes" } }),
      params({ slug, token: bad }),
    );
    expect(r404.status).toBe(404);
    const junk = await rsvpPut(
      req(`/api/invites/${slug}/rsvp/not-a-uuid`, { method: "PUT", json: { guestName: "X", response: "yes" } }),
      params({ slug, token: "not-a-uuid" }),
    );
    expect(junk.status).toBe(404);
  });

  it("replies sort yes → maybe → no for the admin", async () => {
    const { slug, id } = await createInvite();
    await reply(slug, { guestName: "No One", response: "no" });
    await reply(slug, { guestName: "Maybe Mo", response: "maybe" });
    await reply(slug, { guestName: "Yes Yas", response: "yes" });
    await reply(slug, { guestName: "No Two", response: "no" });
    const d = await adminDetail(id);
    expect(d.rsvps.map((r) => r.response)).toEqual(["yes", "maybe", "no", "no"]);
  });

  it("maybe refused when disabled; headcount forced to 1 when not asked", async () => {
    const { slug } = await createInvite({ allowMaybe: "false", askHeadcount: "false" });
    expect((await reply(slug, { guestName: "Mo", response: "maybe" })).status).toBe(422);
    const yes = await reply(slug, { guestName: "Yas", response: "yes", headcount: 6 });
    expect((await yes.json()).headcount).toBe(1);
  });

  it("validates payloads: name required, headcount capped at 20", async () => {
    const { slug } = await createInvite();
    expect((await reply(slug, { guestName: "   ", response: "yes" })).status).toBe(422);
    expect((await reply(slug, { guestName: "Big", response: "yes", headcount: 21 })).status).toBe(422);
    expect((await reply(slug, { guestName: "Odd", response: "sure" })).status).toBe(422);
  });

  it("admin can delete one reply", async () => {
    const { slug, id } = await createInvite();
    await reply(slug, { guestName: "Priya", response: "yes" });
    const [r] = (await adminDetail(id)).rsvps;
    const res = await adminDeleteRsvp(
      req(`/api/admin/invites/${id}/rsvps/${r!.id}`, { method: "DELETE", headers: ADMIN }),
      params({ id, rsvpId: r!.id }),
    );
    expect(res.status).toBe(204);
    expect((await adminDetail(id)).rsvps).toHaveLength(0);
  });

  it(`rate limit returns 429 past ${RATE_MAX_WRITES} writes per IP`, async () => {
    const { slug } = await createInvite();
    const ip = "203.0.113.9";
    for (let i = 0; i < RATE_MAX_WRITES; i++) {
      const r = await reply(slug, { guestName: `Guest ${i}`, response: "yes" }, ip);
      expect(r.status).toBe(201);
    }
    expect((await reply(slug, { guestName: "One too many", response: "yes" }, ip)).status).toBe(429);
    expect((await reply(slug, { guestName: "Other network", response: "yes" })).status).toBe(201);
  });
});

describe("image", () => {
  it("round-trips byte-for-byte with an ETag and revalidates to 304", async () => {
    const { slug } = await createInvite({}, PNG_1PX);
    const res = await publicImage(req(`/api/invites/${slug}/image`), params({ slug }));
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("image/png");
    expect(res.headers.get("cache-control")).toBe("no-cache");
    expect(Buffer.from(await res.arrayBuffer()).equals(PNG_1PX)).toBe(true);
    const etag = res.headers.get("etag")!;
    const again = await publicImage(req(`/api/invites/${slug}/image`, { headers: { "if-none-match": etag } }), params({ slug }));
    expect(again.status).toBe(304);
  });

  it("a rejected upload leaves the old photo intact; remove keeps the invite", async () => {
    const { slug, id } = await createInvite({}, PNG_1PX);
    const fd = new FormData();
    fd.append("image", new File([new Uint8Array(MAX_IMAGE_BYTES + 1)], "huge.jpg", { type: "image/jpeg" }));
    const tooBig = await adminPutImage(req(`/api/admin/invites/${id}/image`, { method: "PUT", body: fd, headers: ADMIN }), params({ id }));
    expect(tooBig.status).toBe(413);

    const fd2 = new FormData();
    fd2.append("image", new File(["<svg/>"], "x.png", { type: "image/png" }));
    const notImage = await adminPutImage(req(`/api/admin/invites/${id}/image`, { method: "PUT", body: fd2, headers: ADMIN }), params({ id }));
    expect(notImage.status).toBe(415);

    const still = await publicImage(req(`/api/invites/${slug}/image`), params({ slug }));
    expect(Buffer.from(await still.arrayBuffer()).equals(PNG_1PX)).toBe(true);

    const del = await adminDeleteImage(req(`/api/admin/invites/${id}/image`, { method: "DELETE", headers: ADMIN }), params({ id }));
    expect(del.status).toBe(204);
    expect((await publicImage(req(`/api/invites/${slug}/image`), params({ slug }))).status).toBe(404);
    expect((await publicInvite(slug)).status).toBe(200);
  });

  it("a swapped photo changes the ETag at the same URL", async () => {
    const { slug, id } = await createInvite({}, PNG_1PX);
    const before = (await publicImage(req(`/api/invites/${slug}/image`), params({ slug }))).headers.get("etag");
    const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(64, 1)]);
    const fd = new FormData();
    fd.append("image", new File([new Uint8Array(jpeg)], "new.jpg", { type: "image/jpeg" }));
    expect((await adminPutImage(req(`/api/admin/invites/${id}/image`, { method: "PUT", body: fd, headers: ADMIN }), params({ id }))).status).toBe(200);
    const after = await publicImage(req(`/api/invites/${slug}/image`, { headers: { "if-none-match": before! } }), params({ slug }));
    expect(after.status).toBe(200);
    expect(after.headers.get("etag")).not.toBe(before);
  });
});
