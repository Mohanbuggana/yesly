import type { NextRequest } from "next/server";
import { NOTIFY_FIRST_N } from "@/lib/constants";
import { db } from "@/lib/db";
import { isoToDbDate, todayInZone } from "@/lib/dates";
import { env, whatsappEnabled } from "@/lib/env";
import { handle, json, errorJson } from "@/lib/http";
import { countsFor } from "@/lib/invites";
import { sendWhatsApp } from "@/lib/whatsapp";

/**
 * Daily digest (Vercel Cron, see vercel.json). After the first NOTIFY_FIRST_N
 * replies the host stops getting one ping per reply; this covers the rest.
 * Vercel sends `Authorization: Bearer $CRON_SECRET` when CRON_SECRET is set.
 */
export async function GET(req: NextRequest) {
  return handle(async () => {
    const e = env();
    if (!e.CRON_SECRET || req.headers.get("authorization") !== `Bearer ${e.CRON_SECRET}`) {
      return errorJson(401, "Unauthorized");
    }
    if (!whatsappEnabled()) return json({ sent: 0, skipped: "whatsapp not configured" });

    const prisma = db();
    const since = new Date(Date.now() - 24 * 3600 * 1000);
    const invites = await prisma.invitation.findMany({
      where: {
        status: "live",
        hostPhone: { not: null },
        eventDate: { gte: isoToDbDate(todayInZone(e.APP_TIMEZONE)) },
      },
      select: { id: true, title: true, hostPhone: true },
    });
    const counts = await countsFor(
      prisma,
      invites.map((i) => i.id),
    );
    let sent = 0;
    for (const inv of invites) {
      const c = counts.get(inv.id)!;
      if (c.replies <= NOTIFY_FIRST_N) continue; // host already got a ping per reply
      const fresh = await prisma.invitationRsvp.count({
        where: { invitationId: inv.id, updatedAt: { gte: since } },
      });
      if (!fresh) continue;
      const summary = `${fresh} new/changed today · yes ${c.yes}, maybe ${c.maybe}, no ${c.no}`;
      await sendWhatsApp(inv.hostPhone, `Daily update for "${inv.title}": ${summary}. ${c.attending} guests coming.`, [
        inv.title,
        "Daily update",
        summary,
        String(c.attending),
      ]);
      sent++;
    }
    return json({ sent });
  });
}
