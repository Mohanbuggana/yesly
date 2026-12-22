import type { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { handle, json, errorJson } from "@/lib/http";
import { getPublicInvite } from "@/lib/invites";
import { isValidSlug } from "@/lib/slug";

export async function GET(_req: NextRequest, ctx: { params: Promise<{ slug: string }> }) {
  return handle(async () => {
    const { slug } = await ctx.params;
    if (!isValidSlug(slug)) return errorJson(404, "Invitation not found");
    return json(await getPublicInvite(db(), slug, env().APP_TIMEZONE));
  });
}
