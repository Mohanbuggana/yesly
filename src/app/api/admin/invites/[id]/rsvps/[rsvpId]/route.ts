import type { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { handle, requireAdmin, uuidParam } from "@/lib/http";
import { deleteRsvp } from "@/lib/invites";

export async function DELETE(req: NextRequest, ctx: { params: Promise<{ id: string; rsvpId: string }> }) {
  return handle(async () => {
    await requireAdmin(req);
    const { id, rsvpId } = await ctx.params;
    await deleteRsvp(db(), uuidParam(id), uuidParam(rsvpId));
    return new Response(null, { status: 204 });
  });
}
