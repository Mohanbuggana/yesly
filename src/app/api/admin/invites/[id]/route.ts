import type { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { handle, json, readJson, requireAdmin, uuidParam } from "@/lib/http";
import { deleteInvite, getAdminInvite, updateInvite } from "@/lib/invites";
import { UpdateInviteSchema } from "@/lib/validation";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(req: NextRequest, ctx: Ctx) {
  return handle(async () => {
    await requireAdmin(req);
    const id = uuidParam((await ctx.params).id);
    return json(await getAdminInvite(db(), id, env().APP_TIMEZONE));
  });
}

export async function PUT(req: NextRequest, ctx: Ctx) {
  return handle(async () => {
    await requireAdmin(req);
    const id = uuidParam((await ctx.params).id);
    const input = UpdateInviteSchema.parse(await readJson(req, 32 * 1024));
    await updateInvite(db(), id, input);
    return json(await getAdminInvite(db(), id, env().APP_TIMEZONE));
  });
}

export async function DELETE(req: NextRequest, ctx: Ctx) {
  return handle(async () => {
    await requireAdmin(req);
    await deleteInvite(db(), uuidParam((await ctx.params).id));
    return new Response(null, { status: 204 });
  });
}
