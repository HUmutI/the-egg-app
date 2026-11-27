"use client";

import { useFormStatus } from "react-dom";
import type { ReactNode } from "react";

/** A submit button that asks first: for the things that can't be taken back. */
export function ConfirmButton({
  children,
  question,
  className = "btn btn--ghost btn--xs btn--tomato",
}: {
  children: ReactNode;
  question: string;
  className?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className={className}
      onClick={(e) => {
        if (!window.confirm(question)) e.preventDefault();
      }}
    >
      {pending ? "…" : children}
    </button>
  );
}
