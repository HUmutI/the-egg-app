"use client";

import { useState, useTransition, type ReactNode } from "react";

type Notice = { ok: true } | { ok: false; error: string } | null;

/**
 * A settings form that answers: "saved ✓", or why not. Sent by hand rather
 * than as a form action, so a refusal leaves everything typed where it is
 * (a form action resets its fields when it comes back).
 */
export function NoticeForm({
  action,
  children,
  className,
  submitLabel = "save",
}: {
  action: (prev: Notice, formData: FormData) => Promise<Notice>;
  children: ReactNode;
  className?: string;
  submitLabel?: string;
}) {
  const [notice, setNotice] = useState<Notice>(null);
  const [pending, start] = useTransition();

  return (
    <form
      className={className}
      onSubmit={(e) => {
        e.preventDefault();
        const formData = new FormData(e.currentTarget);
        start(async () => {
          try {
            setNotice(await action(null, formData));
          } catch {
            setNotice({ ok: false, error: "Couldn't save. Try again." });
          }
        });
      }}
      onInput={() => notice && setNotice(null)}
    >
      {children}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 sm:col-span-2">
        <button type="submit" disabled={pending} aria-busy={pending} className="btn btn--sm">
          {pending ? "saving…" : submitLabel}
        </button>
        <span role="status" className={`font-mono text-xs ${notice && !notice.ok ? "text-tomato" : "text-mint-deep"}`}>
          {notice ? (notice.ok ? "saved ✓" : notice.error) : ""}
        </span>
      </div>
    </form>
  );
}
