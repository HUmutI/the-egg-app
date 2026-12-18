"use client";

import { upload } from "@vercel/blob/client";
import { useEffect, useId, useRef, useState } from "react";
import { DemoVideo } from "@/components/demo-video";
import { VIDEO_CHUNK_BYTES, VIDEO_MAX_BYTES, VIDEO_MAX_LABEL } from "@/lib/video";

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** An answer from /api/video that trying again won't change (signed out, the upload is gone). */
class Fatal extends Error {}

type Chunk = { done: true; id: string } | { done: false; next: number };

async function sendChunk(session: string, file: File, offset: number, ask = false): Promise<Chunk> {
  const res = await fetch("/api/video", {
    method: "PUT",
    headers: { "x-upload-session": session, "x-upload-offset": String(offset), "x-upload-total": String(file.size) },
    body: ask ? new Blob([]) : file.slice(offset, offset + VIDEO_CHUNK_BYTES),
  });
  const data = (await res.json().catch(() => null)) as (Chunk & { error?: string }) | null;
  if (!res.ok || !data) {
    const message = data?.error ?? `the server answered ${res.status}`;
    // 502 is Drive having a moment and 5xx our own server; the rest (400, 401, 410, 413) is final.
    throw res.status >= 500 ? new Error(message) : new Fatal(message);
  }
  return data;
}

/**
 * Send a video to the club's Drive through /api/video, a chunk at a time.
 * A chunk that doesn't make it (the room's Wi-Fi) is tried again after
 * asking how far the upload got, so nothing already sent is sent twice.
 * Gives null when Drive isn't set up on the server.
 */
async function uploadToDrive(file: File, onProgress: (fraction: number) => void): Promise<string | null> {
  const started = await fetch("/api/video", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "start", name: file.name, size: file.size, type: file.type }),
  });
  if (started.status === 501) return null;
  const start = (await started.json().catch(() => null)) as { session?: string; error?: string } | null;
  if (!started.ok || !start?.session) throw new Error(start?.error ?? `the server answered ${started.status}`);

  let offset = 0;
  let misses = 0;
  let id: string | null = null;
  while (!id) {
    try {
      // After a miss, ask where the upload stands before sending anything more.
      const step = await sendChunk(start.session, file, offset, misses > 0);
      misses = 0;
      if (step.done) id = step.id;
      else {
        offset = step.next;
        onProgress(offset / file.size);
      }
    } catch (err) {
      if (err instanceof Fatal || ++misses > 6) throw err;
      await wait(Math.min(1000 * 2 ** misses, 15000));
    }
  }

  const finished = await fetch("/api/video", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "finish", id }),
  });
  const done = (await finished.json().catch(() => null)) as { url?: string; error?: string } | null;
  if (!finished.ok || !done?.url) throw new Error(done?.error ?? `the server answered ${finished.status}`);
  return done.url;
}

/** Where videos went before Drive, and still go until Drive is set up: straight to Vercel Blob. */
async function uploadToBlob(file: File, onProgress: (fraction: number) => void): Promise<string> {
  const ext = (file.name.match(/\.([a-z0-9]+)$/i)?.[1] ?? file.type.split("/")[1] ?? "mp4").toLowerCase();
  const blob = await upload(`videos/${Date.now()}.${ext}`, file, {
    access: "public",
    handleUploadUrl: "/api/upload",
    contentType: file.type,
    multipart: file.size > 8 * 1024 * 1024,
    onUploadProgress: ({ percentage }) => onProgress(percentage / 100),
  });
  return blob.url;
}

/**
 * The demo video: about a minute of the thing working. It goes to the club's
 * Google Drive in chunks, with progress, and picks up again after a dropped
 * connection. Only the resulting URL goes through the form.
 */
export function VideoField({
  name,
  label,
  hint,
  current,
}: {
  name: string;
  label: string;
  hint?: string;
  current?: string | null;
}) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [url, setUrl] = useState<string | null>(null);
  /** The picked file itself, to play back at once: Drive needs a minute before its own player has it. */
  const [local, setLocal] = useState<string | null>(null);
  const [state, setState] = useState<{ kind: "idle" | "busy" | "ok" | "bad"; text: string }>({
    kind: "idle",
    text: "",
  });

  useEffect(() => () => void (local && URL.revokeObjectURL(local)), [local]);

  // Submitting mid-upload would save the form without the video: hold it.
  const busy = state.kind === "busy";
  useEffect(() => {
    const form = inputRef.current?.form;
    if (!form || !busy) return;
    const hold = (e: SubmitEvent) => {
      e.preventDefault();
      e.stopImmediatePropagation();
      setState((s) => ({ ...s, text: `${s.text.split(" — ")[0]} — still uploading, send once it's done` }));
    };
    form.addEventListener("submit", hold, { capture: true });
    return () => form.removeEventListener("submit", hold, { capture: true });
  }, [busy]);

  const onChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("video/")) {
      setState({ kind: "bad", text: "That's not a video." });
      input.value = "";
      return;
    }
    if (file.size > VIDEO_MAX_BYTES) {
      setState({
        kind: "bad",
        text: `That's ${(file.size / 1024 / 1024).toFixed(0)}MB and the limit is ${VIDEO_MAX_LABEL}. Trim it to a minute, or record at 1080p, and try again.`,
      });
      input.value = "";
      return;
    }
    const mb = (file.size / 1024 / 1024).toFixed(0);
    const progress = (fraction: number) => setState({ kind: "busy", text: `uploading ${mb}MB… ${Math.round(fraction * 100)}%` });
    try {
      progress(0);
      const saved = (await uploadToDrive(file, progress)) ?? (await uploadToBlob(file, progress));
      setUrl(saved);
      setLocal(URL.createObjectURL(file));
      setState({ kind: "ok", text: "uploaded ✓" });
    } catch (err) {
      setUrl(null);
      setLocal(null);
      // Picking the same file again only fires a change if the input was emptied first.
      input.value = "";
      setState({ kind: "bad", text: `Upload failed: ${(err as Error).message} Pick the file again to retry.` });
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="font-mono text-xs uppercase tracking-wide text-ink-2">
        {label} {hint && <span className="normal-case tracking-normal">({hint})</span>}
      </label>
      <input type="hidden" name={name} value={url ?? ""} />
      <input
        ref={inputRef}
        id={id}
        type="file"
        accept="video/*"
        onChange={onChange}
        disabled={busy}
        className="field min-w-0 text-sm file:mr-3 file:rounded-full file:border file:border-ink file:bg-cream file:px-3 file:py-1 file:font-mono file:text-xs"
      />
      {state.text && (
        <span className={`text-xs ${state.kind === "bad" ? "text-tomato" : "text-ink-2"}`} aria-live="polite">
          {state.text}
        </span>
      )}
      {local ? (
        <video src={local} controls playsInline preload="metadata" className="max-h-56 w-full max-w-full rounded-xl border border-ink-3 bg-ink" />
      ) : (
        current && <DemoVideo url={current} title="current" className="aspect-video max-h-56 w-full max-w-full rounded-xl border border-ink-3" />
      )}
    </div>
  );
}
