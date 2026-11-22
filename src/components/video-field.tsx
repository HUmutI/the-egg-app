"use client";

import { upload } from "@vercel/blob/client";
import { useEffect, useId, useRef, useState } from "react";

/** Keep in step with VIDEO_MAX_BYTES in src/app/api/upload/route.ts. */
const HARD_LIMIT = 2 * 1024 * 1024 * 1024;

/**
 * The demo video: about a minute of screen recording (2–3 is fine), uploaded straight from the
 * browser to Vercel Blob in parallel chunks (multipart), with progress. Only
 * the resulting URL goes through the form, so size isn't bound by any
 * request-body limit.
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
  const [state, setState] = useState<{ kind: "idle" | "busy" | "ok" | "bad"; text: string }>({
    kind: "idle",
    text: "",
  });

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
    if (file.size > HARD_LIMIT) {
      setState({ kind: "bad", text: "Over 2GB — trim it to a few minutes or export at 1080p and try again." });
      input.value = "";
      return;
    }
    const mb = (file.size / 1024 / 1024).toFixed(0);
    try {
      setState({ kind: "busy", text: `uploading ${mb}MB… 0%` });
      const ext = (file.name.match(/\.([a-z0-9]+)$/i)?.[1] ?? file.type.split("/")[1] ?? "mp4").toLowerCase();
      const blob = await upload(`videos/${Date.now()}.${ext}`, file, {
        access: "public",
        handleUploadUrl: "/api/upload",
        contentType: file.type,
        multipart: file.size > 8 * 1024 * 1024,
        onUploadProgress: ({ percentage }) =>
          setState({ kind: "busy", text: `uploading ${mb}MB… ${Math.round(percentage)}%` }),
      });
      setUrl(blob.url);
      setState({ kind: "ok", text: "uploaded ✓" });
    } catch (err) {
      setUrl(null);
      setState({ kind: "bad", text: `Upload failed: ${(err as Error).message}. Try again.` });
    }
  };

  const preview = url ?? current ?? null;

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
      {preview && (
        <video
          src={preview}
          controls
          playsInline
          preload="metadata"
          className="max-h-56 w-full max-w-full rounded-xl border border-ink-3 bg-ink"
        />
      )}
    </div>
  );
}
