"use client";

import { useFormStatus } from "react-dom";
import type { ReactNode } from "react";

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
  const status = useFormStatus();
  return (
    <button type="submit" disabled={status.pending} className={className} aria-busy={status.pending}>
      {status.pending ? (pending ?? "sending…") : children}
    </button>
  );
}
