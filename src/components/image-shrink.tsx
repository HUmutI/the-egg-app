"use client";

import { useEffect } from "react";

const MAX_EDGE = 1600;
const TARGET_BYTES = 1.5 * 1024 * 1024;
const HARD_LIMIT = 4 * 1024 * 1024;

async function shrink(file: File): Promise<File> {
  if (!file.type.startsWith("image/") || file.type === "image/gif") return file;
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) return file;

  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const w = Math.max(1, Math.round(bitmap.width * scale));
  const h = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return file;
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close?.();

  // PNG screenshots keep PNG unless that's still huge; photos become JPEG.
  const keepPng = file.type === "image/png" && file.size <= TARGET_BYTES && scale === 1;
  if (keepPng) return file;

  let quality = 0.86;
  let blob: Blob | null = null;
  for (let i = 0; i < 4; i++) {
    blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/jpeg", quality));
    if (!blob || blob.size <= TARGET_BYTES) break;
    quality -= 0.14;
  }
  if (!blob) return file;
  const name = file.name.replace(/\.[^.]+$/, "") + ".jpg";
  return new File([blob], name, { type: "image/jpeg", lastModified: Date.now() });
}

/**
 * Phone photos are 5–12MB; server actions on Vercel take 4.5MB at most.
 * This watches every file input in the form, downsizes picked images in
 * the browser, and blocks the submit with a readable message if one is
 * still too big.
 */
export function ImageShrink({ formId }: { formId: string }) {
  useEffect(() => {
    const form = document.getElementById(formId);
    if (!(form instanceof HTMLFormElement)) return;

    const note = (input: HTMLInputElement, text: string, bad = false) => {
      let el = input.parentElement?.querySelector<HTMLElement>("[data-shrink-note]");
      if (!el) {
        el = document.createElement("span");
        el.dataset.shrinkNote = "1";
        el.className = "text-xs";
        input.insertAdjacentElement("afterend", el);
      }
      el.textContent = text;
      el.className = bad ? "text-xs text-tomato" : "text-xs text-ink-2";
    };

    const onChange = async (e: Event) => {
      const input = e.target;
      if (!(input instanceof HTMLInputElement) || input.type !== "file") return;
      const file = input.files?.[0];
      if (!file) {
        input.setCustomValidity("");
        return;
      }
      note(input, "preparing image…");
      try {
        const small = await shrink(file);
        if (small !== file) {
          const dt = new DataTransfer();
          dt.items.add(small);
          input.files = dt.files;
        }
        const size = input.files?.[0]?.size ?? 0;
        if (size > HARD_LIMIT) {
          input.setCustomValidity("This image is too big (over 4MB). Try a screenshot or a smaller photo.");
          note(input, "Too big (over 4MB) even after shrinking — pick a smaller image.", true);
        } else {
          input.setCustomValidity("");
          note(input, `${(size / 1024 / 1024).toFixed(1)}MB, ready`);
        }
      } catch {
        input.setCustomValidity("");
        note(input, file.size > HARD_LIMIT ? "This image is over 4MB; it may fail." : "");
      }
    };

    form.addEventListener("change", onChange);
    return () => form.removeEventListener("change", onChange);
  }, [formId]);

  return null;
}
