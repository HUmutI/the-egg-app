import { drivePreviewUrl, VIDEO_MAX_BYTES } from "@/lib/video";

/**
 * The club's Google Drive, as the place demo videos are kept.
 *
 * It signs in as the club's own Google account with a refresh token
 * (scripts/drive-setup.ts gets one, and makes the folder), because a service
 * account has no storage of its own on a personal Drive. The scope is
 * drive.file: this app sees only the files and the folder it made itself.
 *
 * A video goes up as one of Drive's resumable uploads. The session is opened
 * here; the browser then sends the file through /api/video a chunk at a time,
 * so a dropped connection picks up where it left off, and nothing depends on
 * Google answering the browser directly.
 */
const env = () => ({
  clientId: process.env.GOOGLE_DRIVE_CLIENT_ID,
  clientSecret: process.env.GOOGLE_DRIVE_CLIENT_SECRET,
  refreshToken: process.env.GOOGLE_DRIVE_REFRESH_TOKEN,
  folderId: process.env.GOOGLE_DRIVE_FOLDER_ID,
});

/** False until the four GOOGLE_DRIVE_* variables are set: videos then keep going to Blob. */
export function driveReady() {
  const e = env();
  return !!(e.clientId && e.clientSecret && e.refreshToken && e.folderId);
}

let cached: { token: string; until: number } | null = null;

async function accessToken(): Promise<string> {
  if (cached && cached.until > Date.now() + 60_000) return cached.token;
  const e = env();
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: e.clientId ?? "",
      client_secret: e.clientSecret ?? "",
      refresh_token: e.refreshToken ?? "",
      grant_type: "refresh_token",
    }),
  });
  const data = (await res.json().catch(() => null)) as { access_token?: string; expires_in?: number; error?: string } | null;
  if (!res.ok || !data?.access_token) {
    throw new Error(`Google sign-in for Drive failed (${data?.error ?? res.status}). The refresh token may need renewing.`);
  }
  cached = { token: data.access_token, until: Date.now() + (data.expires_in ?? 3000) * 1000 };
  return cached.token;
}

const SESSION = /^https:\/\/www\.googleapis\.com\/upload\/drive\/v3\/files\?[^\s]*upload_id=[^\s]+$/;

/** Only Drive's own upload sessions are relayed to: the browser hands the URL back with every chunk. */
export const isUploadSession = (url: string) => url.length < 2000 && SESSION.test(url);

/** Open an upload for one video of a known size and type. Returns the session to send chunks to. */
export async function startDriveUpload(file: { name: string; size: number; type: string }): Promise<string> {
  if (!file.type.startsWith("video/")) throw new Error("That's not a video.");
  if (!Number.isInteger(file.size) || file.size <= 0 || file.size > VIDEO_MAX_BYTES) throw new Error("That video is too big.");
  const res = await fetch("https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${await accessToken()}`,
      "Content-Type": "application/json; charset=UTF-8",
      "X-Upload-Content-Type": file.type,
      "X-Upload-Content-Length": String(file.size),
    },
    body: JSON.stringify({ name: file.name.slice(0, 200), parents: [env().folderId] }),
  });
  const session = res.headers.get("location");
  if (!res.ok || !session) throw new Error(`Drive wouldn't start the upload (${res.status}).`);
  return session;
}

export type ChunkResult = { done: true; id: string } | { done: false; next: number };

/**
 * Send the bytes that start at `offset` (or none, to ask how far the upload
 * got). Drive answers with where to carry on from, or with the file once the
 * last byte is in.
 */
export async function sendDriveChunk(session: string, bytes: ArrayBuffer, offset: number, total: number): Promise<ChunkResult> {
  const asking = bytes.byteLength === 0;
  const res = await fetch(session, {
    method: "PUT",
    headers: { "Content-Range": asking ? `bytes */${total}` : `bytes ${offset}-${offset + bytes.byteLength - 1}/${total}` },
    body: new Uint8Array(bytes),
    // 308 is Drive's "carry on", not a redirect to follow.
    redirect: "manual",
  });
  if (res.status === 308) {
    const got = /bytes=0-(\d+)/.exec(res.headers.get("range") ?? "");
    return { done: false, next: got ? Number(got[1]) + 1 : 0 };
  }
  if (res.ok) {
    const file = (await res.json().catch(() => null)) as { id?: string } | null;
    if (file?.id) return { done: true, id: file.id };
  }
  // "Slow down" (429, or a 403 that names a rate limit) and a timeout pass; the other 4xx mean the upload is gone.
  const why = res.status === 403 ? await res.text().catch(() => "") : "";
  const passing = res.status === 429 || res.status === 408 || /rateLimit/i.test(why);
  throw new DriveError(passing ? 503 : res.status, `Drive refused that part of the upload (${res.status}).`);
}

export class DriveError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/**
 * Once a video is in: check it really is one of ours (in the folder, a video,
 * not binned), let anyone with the link watch it, and give back the URL the
 * project keeps.
 */
export async function publishDriveVideo(fileId: string): Promise<string> {
  if (!/^[A-Za-z0-9_-]{10,100}$/.test(fileId)) throw new Error("No such video.");
  const headers = { Authorization: `Bearer ${await accessToken()}` };
  const res = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?fields=id,mimeType,parents,trashed`, { headers });
  const file = (await res.json().catch(() => null)) as { mimeType?: string; parents?: string[]; trashed?: boolean } | null;
  if (!res.ok || !file || file.trashed || !file.mimeType?.startsWith("video/") || !file.parents?.includes(env().folderId ?? "")) {
    throw new Error("No such video.");
  }
  const share = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}/permissions`, {
    method: "POST",
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({ role: "reader", type: "anyone" }),
  });
  if (!share.ok) throw new Error(`The video is in Drive but couldn't be shared (${share.status}).`);
  return drivePreviewUrl(fileId);
}
