import { put } from "@vercel/blob";

const MAX_BYTES = 4 * 1024 * 1024;
const TYPES = new Set(["image/png", "image/jpeg", "image/webp", "image/gif", "image/heic", "image/heif"]);

/**
 * Store an uploaded image (a screenshot, a team photo) in Vercel Blob.
 * Returns null when no file was picked.
 */
export async function uploadImage(
  file: FormDataEntryValue | null,
  folder: "covers" | "teams",
  label = "Image",
): Promise<string | null> {
  if (!(file instanceof File) || file.size === 0) return null;
  if (!TYPES.has(file.type)) throw new Error(`${label} must be a PNG, JPG, WebP or GIF.`);
  if (file.size > MAX_BYTES) throw new Error(`${label} must be under 4MB.`);

  const ext = file.type === "image/jpeg" ? "jpg" : file.type.split("/")[1].replace("heif", "heic");
  const blob = await put(`${folder}/${Date.now()}.${ext}`, file, {
    access: "public",
    contentType: file.type,
    addRandomSuffix: true,
  });
  return blob.url;
}

export const uploadCover = (file: FormDataEntryValue | null) => uploadImage(file, "covers", "Cover");
export const uploadTeamPhoto = (file: FormDataEntryValue | null) => uploadImage(file, "teams", "Team photo");
