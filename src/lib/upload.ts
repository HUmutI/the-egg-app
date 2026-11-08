import { put } from "@vercel/blob";

const MAX_BYTES = 4 * 1024 * 1024;
const TYPES = new Set(["image/png", "image/jpeg", "image/webp", "image/gif"]);

/**
 * Store a project cover (a screenshot, a photo of the whiteboard, whatever)
 * in Vercel Blob. Returns null when no file was picked.
 */
export async function uploadCover(file: FormDataEntryValue | null): Promise<string | null> {
  if (!(file instanceof File) || file.size === 0) return null;
  if (!TYPES.has(file.type)) throw new Error("Cover must be a PNG, JPG, WebP or GIF.");
  if (file.size > MAX_BYTES) throw new Error("Cover must be under 4MB.");

  const ext = file.type === "image/jpeg" ? "jpg" : file.type.split("/")[1];
  const blob = await put(`covers/${Date.now()}.${ext}`, file, {
    access: "public",
    contentType: file.type,
    addRandomSuffix: true,
  });
  return blob.url;
}
