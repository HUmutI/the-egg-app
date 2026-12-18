/**
 * Demo videos: where they may live and how big they may be. Shared by the
 * browser and the server, so nothing here touches a secret.
 *
 * New ones go to the club's Google Drive (lib/drive.ts) and play in Drive's
 * own player; the ones from earlier Sundays stay where they were, on Blob.
 */

/** A minute of phone video: 1080p is about 60–130MB, 4K at 30fps about 170MB. */
export const VIDEO_MAX_BYTES = 300 * 1024 * 1024;
export const VIDEO_MAX_LABEL = "300MB";

/** What a chunk through our own server may weigh: Drive wants multiples of 256KB, Vercel caps a request at 4.5MB. */
export const VIDEO_CHUNK_BYTES = 4 * 1024 * 1024;

const DRIVE = /^https:\/\/drive\.google\.com\/file\/d\/([A-Za-z0-9_-]{10,100})\/preview$/;
const BLOB = /^https:\/\/[a-z0-9-]+\.public\.blob\.vercel-storage\.com\//i;

export const drivePreviewUrl = (fileId: string) => `https://drive.google.com/file/d/${fileId}/preview`;

/** The Drive file behind a stored video URL, if it is one. */
export function driveFileId(url: string | null | undefined): string | null {
  return DRIVE.exec(url ?? "")?.[1] ?? null;
}

/** A video URL the upload flow could have produced (Drive or Blob), or null. */
export function videoUrl(v: unknown): string | null {
  const s = String(v ?? "").trim();
  return DRIVE.test(s) || BLOB.test(s) ? s : null;
}
