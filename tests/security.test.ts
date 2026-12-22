import { beforeEach, describe, expect, it } from "vitest";
import { GET as adminList, POST as adminCreate } from "@/app/api/admin/invites/route";
import { PUT as adminPutInvite } from "@/app/api/admin/invites/[id]/route";
import { GET as cron } from "@/app/api/cron/digest/route";
import { POST as login } from "@/app/api/admin/login/route";
import { db } from "@/lib/db";
import { AUTH_FAIL_MAX_GLOBAL, AUTH_FAIL_MAX_PER_IP, clientIp } from "@/lib/rate-limit";
import { cleanTemplateParam } from "@/lib/whatsapp";
import { ADMIN, isoInDays, params, req, resetDb } from "./helpers";

beforeEach(resetDb);

const wrong = (ip: string) => ({ authorization: "Bearer wrong-password", "x-forwarded-for": ip });

describe("admin password guessing", () => {
  it("locks an IP after repeated wrong Bearer passwords, even for the right one", async () => {
    for (let i = 0; i < AUTH_FAIL_MAX_PER_IP; i++) {
      expect((await adminList(req("/api/admin/invites", { headers: wrong("9.9.9.9") }))).status).toBe(401);
    }
    const right = await adminList(req("/api/admin/invites", { headers: { ...ADMIN, "x-forwarded-for": "9.9.9.9" } }));
    expect(right.status).toBe(429);
    // another client is unaffected
    expect((await adminList(req("/api/admin/invites", { headers: ADMIN }))).status).toBe(200);
  });

  it("never throttles the correct password", async () => {
    for (let i = 0; i < 30; i++) {
      const r = await adminList(req("/api/admin/invites", { headers: { ...ADMIN, "x-forwarded-for": "8.8.8.8" } }));
      expect(r.status).toBe(200);
    }
  });

  it("a global cap holds when the attacker rotates IPs", async () => {
    for (let i = 0; i < AUTH_FAIL_MAX_GLOBAL; i++) {
      await adminList(req("/api/admin/invites", { headers: wrong(`7.7.${Math.floor(i / 200)}.${i}`) }));
    }
    const res = await login(req("/api/admin/login", { method: "POST", json: { password: "test-password-123" } }));
    expect(res.status).toBe(429);
  });

  it("login counts only failures", async () => {
    for (let i = 0; i < 15; i++) {
      const ok = await login(req("/api/admin/login", { method: "POST", json: { password: "test-password-123" }, ip: "6.6.6.6" }));
      expect(ok.status).toBe(200);
    }
    for (let i = 0; i < AUTH_FAIL_MAX_PER_IP; i++) {
      await login(req("/api/admin/login", { method: "POST", json: { password: "nope" }, ip: "6.6.6.6" }));
    }
    const locked = await login(req("/api/admin/login", { method: "POST", json: { password: "nope" }, ip: "6.6.6.6" }));
    expect(locked.status).toBe(429);
  });
});

describe("clientIp", () => {
  const h = (v?: string) => new Headers(v ? { "x-forwarded-for": v } : {});
  it("takes the entry a trusted proxy appended, not what the client claimed", () => {
    expect(clientIp(h("1.1.1.1, 203.0.113.7"))).toBe("203.0.113.7");
    expect(clientIp(h("203.0.113.7"))).toBe("203.0.113.7");
  });
  it("is unknown without the header", () => {
    expect(clientIp(h())).toBe("unknown");
  });
});

describe("digest cron", () => {
  it("requires the cron secret", async () => {
    expect((await cron(req("/api/cron/digest"))).status).toBe(401);
    expect((await cron(req("/api/cron/digest", { headers: { authorization: "Bearer nope" } }))).status).toBe(401);
  });
  it("purges old rate counters", async () => {
    await db().$executeRaw`INSERT INTO rate_hits (key, bucket, count) VALUES ('old', now() - interval '3 days', 5)`;
    const res = await cron(req("/api/cron/digest", { headers: { authorization: "Bearer test-cron-secret" } }));
    expect(res.status).toBe(200);
    expect((await res.json()).purged).toBe(1);
  });
});

describe("whatsapp template params", () => {
  it("strips newlines, tabs and space runs, and never sends an empty value", () => {
    expect(cleanTemplateParam("a\nb\t\tc    d")).toBe("a b c d");
    expect(cleanTemplateParam("  \n ")).toBe("-");
  });
});

describe("input validation", () => {
  async function create(fields: Record<string, string>) {
    const fd = new FormData();
    for (const [k, v] of Object.entries({ title: "Party", eventDate: isoInDays(10), ...fields })) fd.append(k, v);
    return adminCreate(req("/api/admin/invites", { method: "POST", body: fd, headers: ADMIN }));
  }
  it("rejects a reply-by date after the event", async () => {
    expect((await create({ rsvpDeadline: isoInDays(11) })).status).toBe(422);
    expect((await create({ rsvpDeadline: isoInDays(10) })).status).toBe(201);
  });
  it("rejects a junk host phone but accepts common formats", async () => {
    expect((await create({ hostPhone: "call me" })).status).toBe(422);
    expect((await create({ hostPhone: "123" })).status).toBe(422);
    expect((await create({ hostPhone: "+1 (469) 555-0199" })).status).toBe(201);
    expect((await create({ hostPhone: "" })).status).toBe(201);
  });
  it("checks the deadline against the stored event date on edit", async () => {
    const { id } = (await (await create({ rsvpDeadline: isoInDays(5) })).json()) as { id: string };
    const put = (body: Record<string, unknown>) =>
      adminPutInvite(req(`/api/admin/invites/${id}`, { method: "PUT", json: body, headers: ADMIN }), params({ id }));
    expect((await put({ eventDate: isoInDays(2) })).status).toBe(422); // would put the deadline after the event
    expect((await put({ rsvpDeadline: isoInDays(12) })).status).toBe(422);
    expect((await put({ title: "Renamed" })).status).toBe(200);
    expect((await put({ eventDate: isoInDays(20), rsvpDeadline: isoInDays(15) })).status).toBe(200);
  });
});

describe("database constraints", () => {
  it("refuse an unknown status or response", async () => {
    await expect(
      db().$executeRawUnsafe(`INSERT INTO invitations (title, slug, event_date, status) VALUES ('x','abcdefghjk', now(), 'bogus')`),
    ).rejects.toThrow();
    const inv = await db().invitation.create({ data: { title: "x", slug: "abcdefghjm", eventDate: new Date() } });
    await expect(
      db().$executeRawUnsafe(
        `INSERT INTO invitation_rsvps (invitation_id, guest_name, response) VALUES ('${inv.id}', 'g', 'perhaps')`,
      ),
    ).rejects.toThrow();
  });
});
