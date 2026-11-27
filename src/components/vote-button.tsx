"use client";

import { useFormStatus } from "react-dom";

/**
 * A vote on an idea. Like the heart button it locks while the action runs
 * and shows where it's headed; with no votes left it says so instead.
 */
export function VoteButton({ voted, spent }: { voted: boolean; spent: boolean }) {
  const { pending } = useFormStatus();
  const on = pending ? !voted : voted;
  if (spent && !voted && !pending) {
    return (
      <span className="btn btn--ghost btn--sm is-off" title="Take a vote back to move it here">
        no votes left
      </span>
    );
  }
  return (
    <button
      type="submit"
      disabled={pending}
      aria-pressed={on}
      aria-label={on ? "take your vote back" : "vote for this idea"}
      className={`btn btn--ghost btn--sm btn--tomato min-w-[84px] ${on ? "is-on" : ""} ${pending ? "opacity-80" : ""}`}
    >
      {on ? "voted ✓" : "vote"}
    </button>
  );
}
