import type { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { handle, json, requireAdmin, errorJson, uuidParam } from "@/lib/http";
import { readImage } from "@/lib/image";
import { setInviteImage } from "@/lib/invites";
import { serveImage } from "@/lib/serve-image";

type Ctx = { params: Promise<{ id: string }> };

/** Admin view of the photo — works for drafts too. */
export async function GET(req: NextRequest, ctx: Ctx) {
  return handle(async () => {
    await requireAdmin(req);
    return serveImage(db(), req, { id: uuidParam((await ctx.params).id) });
  });
}

/** Replace the photo. A rejected upload leaves the old one untouched. */
export async function PUT(req: NextRequest, ctx: Ctx) {
  return handle(async () => {
    await requireAdmin(req);
    const id = uuidParam((await ctx.params).id);
    const form = await req.formData();
    const image = await readImage(form.get("image"));
    if (!image) return errorJson(422, "Choose a photo to upload");
    if (!image.ok) return errorJson(image.status, image.error);
    await setInviteImage(db(), id, image);
    return json({ ok: true });
  });
}

export async function DELETE(req: NextRequest, ctx: Ctx) {
  return handle(async () => {
    await requireAdmin(req);
    await setInviteImage(db(), uuidParam((await ctx.params).id), null);
    return new Response(null, { status: 204 });
  });
}
