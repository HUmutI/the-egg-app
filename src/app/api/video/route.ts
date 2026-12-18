import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { DriveError, driveReady, isUploadSession, publishDriveVideo, sendDriveChunk, startDriveUpload } from "@/lib/drive";
import { VIDEO_CHUNK_BYTES, VIDEO_MAX_BYTES } from "@/lib/video";

/**
 * A demo video on its way to the club's Drive (lib/drive.ts), in three moves:
 *
 *   POST { action: "start", name, size, type }  → { session }
 *   PUT  a chunk (x-upload-session, -offset, -total; an empty body asks how far it got)
 *                                               → { next } or { done, id }
 *   POST { action: "finish", id }               → { url }
 *
 * Chunks pass through here rather than going from the browser to Google, so
 * each one fits Vercel's 4.5MB request cap and Drive's answers (where to
 * resume from) are read on the server. 501 means Drive isn't set up: the
 * field falls back to Blob.
 */
const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });

async function signedIn() {
  const { userId } = await auth();
  return !!userId;
}

export async function POST(request: Request) {
  if (!(await signedIn())) return bad("Sign in to upload.", 401);
  if (!driveReady()) return bad("Drive isn't set up.", 501);
  const body = (await request.json().catch(() => null)) as { action?: string; name?: unknown; size?: unknown; type?: unknown; id?: unknown } | null;
  try {
    if (body?.action === "start") {
      const session = await startDriveUpload({ name: String(body.name ?? "demo"), size: Number(body.size), type: String(body.type ?? "") });
      return NextResponse.json({ session });
    }
    if (body?.action === "finish") {
      return NextResponse.json({ url: await publishDriveVideo(String(body.id ?? "")) });
    }
    return bad("Unknown action.");
  } catch (err) {
    return bad((err as Error).message, 502);
  }
}

export async function PUT(request: Request) {
  if (!(await signedIn())) return bad("Sign in to upload.", 401);
  const session = request.headers.get("x-upload-session") ?? "";
  const offset = Number(request.headers.get("x-upload-offset"));
  const total = Number(request.headers.get("x-upload-total"));
  if (!isUploadSession(session)) return bad("Bad upload session.");
  if (!Number.isInteger(offset) || !Number.isInteger(total) || offset < 0 || total <= 0 || total > VIDEO_MAX_BYTES || offset > total) {
    return bad("Bad upload position.");
  }
  const bytes = await request.arrayBuffer();
  if (bytes.byteLength > VIDEO_CHUNK_BYTES || offset + bytes.byteLength > total) return bad("That part is too big.");
  try {
    return NextResponse.json(await sendDriveChunk(session, bytes, offset, total));
  } catch (err) {
    // A 4xx from Drive (the session is gone) won't get better by trying again; anything else might.
    const fatal = err instanceof DriveError && err.status >= 400 && err.status < 500;
    return bad((err as Error).message, fatal ? 410 : 502);
  }
}
