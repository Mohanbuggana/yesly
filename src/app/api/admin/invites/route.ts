import type { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { handle, json, requireAdmin, errorJson } from "@/lib/http";
import { readImage } from "@/lib/image";
import { createInvite, listInvites } from "@/lib/invites";
import { CreateInviteSchema } from "@/lib/validation";

export async function GET(req: NextRequest) {
  return handle(async () => {
    await requireAdmin(req);
    return json(await listInvites(db(), env().APP_TIMEZONE));
  });
}

export async function POST(req: NextRequest) {
  return handle(async () => {
    await requireAdmin(req);
    const form = await req.formData();
    const fields: Record<string, string> = {};
    for (const [k, v] of form.entries()) if (typeof v === "string") fields[k] = v;
    const input = CreateInviteSchema.parse(fields);
    const image = await readImage(form.get("image"));
    if (image && !image.ok) return errorJson(image.status, image.error);
    const created = await createInvite(db(), input, image);
    return json(created, 201);
  });
}
