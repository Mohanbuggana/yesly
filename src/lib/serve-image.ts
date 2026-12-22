import type { PrismaClient } from "@/generated/prisma/client";
import { getImageBytes, getImageEtag } from "@/lib/invites";

/**
 * The image URL never changes when the photo is swapped, so a max-age would
 * pin the old picture for a day. ETag + no-cache: every load revalidates and
 * gets an empty 304 when nothing changed. The hash is computed in Postgres so
 * a 304 never pulls the bytes.
 */
export async function serveImage(
  prisma: PrismaClient,
  req: Request,
  where: { slug: string } | { id: string },
): Promise<Response> {
  const meta = await getImageEtag(prisma, where);
  if (!meta) return new Response(null, { status: 404 });
  const headers = {
    ETag: meta.etag,
    "Cache-Control": "no-cache",
    "X-Content-Type-Options": "nosniff",
  };
  const inm = req.headers.get("if-none-match");
  if (inm && inm.split(",").some((t) => t.trim().replace(/^W\//, "") === meta.etag)) {
    return new Response(null, { status: 304, headers });
  }
  const bytes = await getImageBytes(prisma, where);
  if (!bytes) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(bytes), {
    status: 200,
    headers: { ...headers, "Content-Type": meta.mime, "Content-Length": String(bytes.length) },
  });
}
