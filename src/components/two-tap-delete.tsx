"use client";

import { useEffect, useState } from "react";
import { useFormStatus } from "react-dom";

/**
 * A delete that takes two taps: the first arms it ("sure?"), the second
 * sends. It disarms itself after a few seconds, so a stray tap on a phone
 * never deletes anything.
 */
export function TwoTapDelete({ label = "delete", className = "" }: { label?: string; className?: string }) {
  const { pending } = useFormStatus();
  const [armed, setArmed] = useState(false);

  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 4000);
    return () => clearTimeout(t);
  }, [armed]);

  if (!armed) {
    return (
      <button type="button" onClick={() => setArmed(true)} className={`btn btn--ghost btn--xs btn--tomato ${className}`}>
        {label}
      </button>
    );
  }
  return (
    <span className={`inline-flex items-center gap-1.5 ${className}`}>
      <button type="submit" disabled={pending} className="btn btn--xs is-on" aria-label="yes, delete it">
        {pending ? "…" : "sure? delete"}
      </button>
      <button type="button" onClick={() => setArmed(false)} className="btn btn--ghost btn--xs" aria-label="keep it">
        keep
      </button>
    </span>
  );
}
