import { IMAGE_MIMES, MAX_IMAGE_BYTES } from "@/lib/constants";

export type ImageCheck =
  | { ok: true; bytes: Buffer; mime: (typeof IMAGE_MIMES)[number]; name: string }
  | { ok: false; status: 413 | 415 | 422; error: string };

/** Trust the bytes, not the client's Content-Type. */
export function sniffMime(b: Buffer): (typeof IMAGE_MIMES)[number] | null {
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.length >= 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])))
    return "image/png";
  if (b.length >= 12 && b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WEBP")
    return "image/webp";
  if (b.length >= 6 && (b.toString("ascii", 0, 6) === "GIF87a" || b.toString("ascii", 0, 6) === "GIF89a"))
    return "image/gif";
  return null;
}

export async function readImage(file: FormDataEntryValue | null): Promise<ImageCheck | null> {
  if (!file || typeof file === "string" || file.size === 0) return null;
  if (file.size > MAX_IMAGE_BYTES) {
    return { ok: false, status: 413, error: `Photo is over ${MAX_IMAGE_BYTES / 1024 / 1024} MB` };
  }
  const bytes = Buffer.from(await file.arrayBuffer());
  const mime = sniffMime(bytes);
  if (!mime) return { ok: false, status: 415, error: "Use a JPEG, PNG, WebP or GIF photo" };
  return { ok: true, bytes, mime, name: (file.name || "photo").slice(0, 255) };
}
