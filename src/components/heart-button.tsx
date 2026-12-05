"use client";

import { useFormStatus } from "react-dom";

/**
 * The vote button. Locks while the action runs so a second tap on a slow
 * phone connection doesn't take the heart straight back, and shows the
 * optimistic count meanwhile. Without a `count` it says "like" or "liked"
 * instead: the idea round keeps its numbers hidden until voting closes.
 */
export function HeartButton({ count, liked }: { count?: number; liked: boolean }) {
  const { pending } = useFormStatus();
  const on = pending ? !liked : liked;
  const shown = count === undefined ? (on ? "liked" : "like") : pending ? (liked ? count - 1 : count + 1) : count;
  return (
    <button
      type="submit"
      disabled={pending}
      aria-pressed={on}
      aria-label={on ? "take your heart back" : "give a heart"}
      className={`btn btn--ghost btn--sm btn--tomato min-w-[72px] ${on ? "is-on" : ""} ${pending ? "opacity-80" : ""}`}
    >
      <span className={pending && on ? "heart-pop" : undefined} aria-hidden="true">
        ♥
      </span>{" "}
      {shown}
    </button>
  );
}
