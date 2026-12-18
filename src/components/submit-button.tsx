"use client";

import { useFormStatus } from "react-dom";
import type { ReactNode } from "react";
import { useFormPending } from "@/components/action-form";

/**
 * A submit button that locks itself while the server action runs, so a slow
 * upload doesn't turn into fourteen copies of the same project.
 */
export function SubmitButton({
  children,
  pending,
  className = "btn",
}: {
  children: ReactNode;
  pending?: ReactNode;
  className?: string;
}) {
  // A plain `action=` form reports through useFormStatus, an ActionForm through its own context.
  const status = useFormStatus();
  const busy = useFormPending() || status.pending;
  return (
    <button type="submit" disabled={busy} className={className} aria-busy={busy}>
      {busy ? (pending ?? "sending…") : children}
    </button>
  );
}
