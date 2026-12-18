"use client";

import { upload } from "@vercel/blob/client";
import Image from "next/image";
import { useEffect, useId, useRef, useState } from "react";

const MAX_EDGE = 2000;
const TARGET_BYTES = 2 * 1024 * 1024;
const HARD_LIMIT = 25 * 1024 * 1024;

async function shrink(file: File): Promise<File> {
  if (!file.type.startsWith("image/") || file.type === "image/gif") return file;
  if (file.size <= TARGET_BYTES && file.type !== "image/heic" && file.type !== "image/heif") return file;
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) return file;

  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) return file;
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close?.();

  let quality = 0.88;
  let blob: Blob | null = null;
  for (let i = 0; i < 4; i++) {
    blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/jpeg", quality));
    if (!blob || blob.size <= TARGET_BYTES) break;
    quality -= 0.14;
  }
  if (!blob) return file;
  return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" });
}

/**
 * An image field that uploads straight from the browser to Vercel Blob the
 * moment a file is picked, then hands the form only the resulting URL. No
 * server-action body limit applies; big phone photos are downsized first.
 */
export function BlobField({
  name,
  folder,
  label,
  hint,
  current,
}: {
  name: string;
  folder: "covers" | "teams" | "avatars";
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

  // Submitting mid-upload would save the form without the picture; hold the
  // submit until the upload lands.
  const busy = state.kind === "busy";
  useEffect(() => {
    const form = inputRef.current?.form;
    if (!form || !busy) return;
    const hold = (e: SubmitEvent) => {
      e.preventDefault();
      e.stopImmediatePropagation();
      setState((s) => ({ ...s, text: "still uploading — give it a second, then send" }));
    };
    form.addEventListener("submit", hold, { capture: true });
    return () => form.removeEventListener("submit", hold, { capture: true });
  }, [busy]);

  const onChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setState({ kind: "bad", text: "That's not an image." });
      input.value = "";
      return;
    }
    if (file.size > HARD_LIMIT) {
      setState({ kind: "bad", text: "Over 25MB — pick a smaller one." });
      input.value = "";
      return;
    }
    try {
      setState({ kind: "busy", text: "preparing…" });
      const small = await shrink(file);
      setState({ kind: "busy", text: `uploading ${(small.size / 1024 / 1024).toFixed(1)}MB…` });
      const ext = small.type === "image/jpeg" ? "jpg" : small.type.split("/")[1] ?? "img";
      const blob = await upload(`${folder}/${Date.now()}.${ext}`, small, {
        access: "public",
        handleUploadUrl: "/api/upload",
        contentType: small.type,
      });
      setUrl(blob.url);
      setState({ kind: "ok", text: "uploaded ✓" });
    } catch (err) {
      setUrl(null);
      // Picking the same file again only fires a change if the input was emptied first.
      input.value = "";
      setState({ kind: "bad", text: `Upload failed: ${(err as Error).message}. Try again or skip it.` });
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
        accept="image/*"
        onChange={onChange}
        disabled={state.kind === "busy"}
        className="field min-w-0 text-sm file:mr-3 file:rounded-full file:border file:border-ink file:bg-cream file:px-3 file:py-1 file:font-mono file:text-xs"
      />
      {state.text && (
        <span className={`text-xs ${state.kind === "bad" ? "text-tomato" : "text-ink-2"}`} aria-live="polite">
          {state.text}
        </span>
      )}
      {preview && (
        <Image
          src={preview}
          alt=""
          width={320}
          height={200}
          className="h-28 w-auto max-w-full rounded-xl border border-ink-3 object-cover"
        />
      )}
    </div>
  );
}
