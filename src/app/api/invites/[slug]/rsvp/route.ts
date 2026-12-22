import { after, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { handle, json, readJson, errorJson } from "@/lib/http";
import { recordRsvp, shouldNotifyHost } from "@/lib/invites";
import { notifyHostOfReply } from "@/lib/notify";
import { clientIp, hitRateLimit } from "@/lib/rate-limit";
import { isValidSlug } from "@/lib/slug";
import { RsvpSchema } from "@/lib/validation";

export async function POST(req: NextRequest, ctx: { params: Promise<{ slug: string }> }) {
  return handle(async () => {
    const { slug } = await ctx.params;
    if (!isValidSlug(slug)) return errorJson(404, "Invitation not found");
    if (await hitRateLimit(`rsvp:${clientIp(req.headers)}`)) {
      return errorJson(429, "Too many replies from this network. Try again in a few minutes.");
    }
    const input = RsvpSchema.parse(await readJson(req, 8 * 1024));
    const result = await recordRsvp(db(), slug, input, env().APP_TIMEZONE);
    if (shouldNotifyHost(result)) {
      // Fire-and-forget after the response is sent; never slows or fails the guest.
      after(() => notifyHostOfReply(result.invite, result.rsvp));
    }
    return json(result.rsvp, result.created ? 201 : 200);
  });
}
