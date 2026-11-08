"use client";

import { useEffect } from "react";

/**
 * Keeps a form's text fields in localStorage so a refresh (or a dropped
 * connection in a room with bad Wi-Fi) doesn't wipe what someone typed.
 * Files can't be persisted by browsers, so covers need re-picking.
 * Cleared when the form submits.
 */
export function FormDraft({ formId, storageKey }: { formId: string; storageKey: string }) {
  useEffect(() => {
    const form = document.getElementById(formId);
    if (!(form instanceof HTMLFormElement)) return;
    const key = `draft:${storageKey}`;

    const fields = () =>
      Array.from(form.elements).filter(
        (el): el is HTMLInputElement | HTMLTextAreaElement =>
          (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) &&
          !!el.name &&
          el.type !== "file" &&
          el.type !== "hidden" &&
          el.type !== "submit",
      );

    try {
      const saved = JSON.parse(localStorage.getItem(key) ?? "null") as Record<string, string | string[]> | null;
      if (saved) {
        for (const el of fields()) {
          const v = saved[el.name];
          if (v === undefined) continue;
          if (el instanceof HTMLInputElement && el.type === "checkbox") {
            el.checked = Array.isArray(v) && v.includes(el.value);
          } else if (!Array.isArray(v)) {
            el.value = v;
          }
        }
      }
    } catch {
      // storage blocked or corrupt: just don't restore
    }

    const save = () => {
      const data: Record<string, string | string[]> = {};
      for (const el of fields()) {
        if (el instanceof HTMLInputElement && el.type === "checkbox") {
          const list = (data[el.name] as string[] | undefined) ?? [];
          if (el.checked) list.push(el.value);
          data[el.name] = list;
        } else {
          data[el.name] = el.value;
        }
      }
      try {
        localStorage.setItem(key, JSON.stringify(data));
      } catch {
        // ignore
      }
    };
    const clear = () => {
      try {
        localStorage.removeItem(key);
      } catch {
        // ignore
      }
    };

    form.addEventListener("input", save);
    form.addEventListener("change", save);
    form.addEventListener("submit", clear);
    return () => {
      form.removeEventListener("input", save);
      form.removeEventListener("change", save);
      form.removeEventListener("submit", clear);
    };
  }, [formId, storageKey]);

  return null;
}
