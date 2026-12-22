import type { NextRequest } from "next/server";
import { NOTIFY_FIRST_N } from "@/lib/constants";
import { db } from "@/lib/db";
import { isoToDbDate, todayInZone } from "@/lib/dates";
import { env, whatsappEnabled } from "@/lib/env";
import { handle, json, errorJson } from "@/lib/http";
import { countsFor } from "@/lib/invites";
import { purgeRateHits } from "@/lib/rate-limit";
import { sendWhatsApp } from "@/lib/whatsapp";

export const maxDuration = 60;

const SEND_CONCURRENCY = 5;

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
    const purged = await purgeRateHits().catch((err: unknown) => {
      console.error("[yesly] rate_hits purge failed", err);
      return 0;
    });
    if (!whatsappEnabled()) return json({ sent: 0, purged, skipped: "whatsapp not configured" });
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
    const ids = invites.map((i) => i.id);
    const counts = await countsFor(prisma, ids);
    const freshRows = await prisma.invitationRsvp.groupBy({
      by: ["invitationId"],
      where: { invitationId: { in: ids }, updatedAt: { gte: since } },
      _count: { _all: true },
    });
    const freshById = new Map(freshRows.map((r) => [r.invitationId, r._count._all]));
    const due = invites.filter((inv) => counts.get(inv.id)!.replies > NOTIFY_FIRST_N && freshById.get(inv.id));
    // sendWhatsApp never throws, so a bad number can't stop the rest.
    for (let i = 0; i < due.length; i += SEND_CONCURRENCY) {
      await Promise.all(
        due.slice(i, i + SEND_CONCURRENCY).map((inv) => {
          const c = counts.get(inv.id)!;
          const summary = `${freshById.get(inv.id)} new/changed today · yes ${c.yes}, maybe ${c.maybe}, no ${c.no}`;
          return sendWhatsApp(inv.hostPhone, `Daily update for "${inv.title}": ${summary}. ${c.attending} guests coming.`, [
            inv.title,
            "Daily update",
            summary,
            String(c.attending),
          ]);
        }),
      );
    }
    return json({ sent: due.length, purged });
  });
}
