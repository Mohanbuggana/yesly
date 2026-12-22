import type { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { handle, json, readJson, errorJson, uuidParam } from "@/lib/http";
import { getRsvpByToken, updateRsvpByToken } from "@/lib/invites";
import { clientIp, hitRateLimit } from "@/lib/rate-limit";
import { isValidSlug } from "@/lib/slug";
import { RsvpSchema } from "@/lib/validation";

type Ctx = { params: Promise<{ slug: string; token: string }> };

export async function GET(_req: NextRequest, ctx: Ctx) {
  return handle(async () => {
    const { slug, token } = await ctx.params;
    if (!isValidSlug(slug)) return errorJson(404, "Invitation not found");
    return json(await getRsvpByToken(db(), slug, uuidParam(token)));
  });
}

export async function PUT(req: NextRequest, ctx: Ctx) {
  return handle(async () => {
    const { slug, token } = await ctx.params;
    if (!isValidSlug(slug)) return errorJson(404, "Invitation not found");
    const editToken = uuidParam(token);
    if (await hitRateLimit(`rsvp:${clientIp(req.headers)}`)) {
      return errorJson(429, "Too many replies from this network. Try again in a few minutes.");
    }
    const input = RsvpSchema.parse(await readJson(req, 8 * 1024));
    return json(await updateRsvpByToken(db(), slug, editToken, input, env().APP_TIMEZONE));
  });
}
