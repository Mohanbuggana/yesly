import type { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { handle } from "@/lib/http";
import { serveImage } from "@/lib/serve-image";
import { isValidSlug } from "@/lib/slug";

export async function GET(req: NextRequest, ctx: { params: Promise<{ slug: string }> }) {
  return handle(async () => {
    const { slug } = await ctx.params;
    if (!isValidSlug(slug)) return new Response(null, { status: 404 });
    return serveImage(db(), req, { slug });
  });
}
