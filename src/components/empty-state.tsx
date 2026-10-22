import type { ReactNode } from "react";
import { HandEgg, type EggFill } from "./hand-egg";

/**
 * "Nothing here yet" as part of the design, not a fallback string: a dashed
 * placeholder egg (the-egg-club's "this could be you"), a hand-written note,
 * a display line and, when there's something to do, the button to do it.
 */
export function EmptyState({
  note = "this could be you",
  title,
  body,
  action,
  tone = "dashed",
  seed = 23,
  compact = false,
}: {
  note?: string | null;
  title: ReactNode;
  body?: ReactNode;
  action?: ReactNode;
  tone?: "dashed" | EggFill;
  seed?: number;
  compact?: boolean;
}) {
  return (
    <div
      className={`relative flex flex-col items-center rounded-[var(--radius-egg)] border border-dashed border-ink-3 bg-cream/60 text-center ${
        compact ? "px-6 py-8" : "px-6 py-12 sm:py-14"
      }`}
    >
      <div className="relative">
        <HandEgg
          seed={seed}
          size={compact ? 64 : 84}
          dashed={tone === "dashed"}
          fill={tone === "dashed" ? "cream" : tone}
          shape={{ lean: -4 }}
          idle
        />
        {note && (
          <span className="hand pointer-events-none mt-1 block rotate-[-4deg] text-[22px] sm:absolute sm:-right-2 sm:top-1 sm:mt-0 sm:w-max sm:translate-x-full sm:rotate-[8deg] sm:text-2xl">
            {note}
          </span>
        )}
      </div>
      <h3
        className={`mt-5 max-w-sm font-display font-medium leading-[1.1] text-balance ${
          compact ? "text-[clamp(20px,2vw,24px)]" : "text-[clamp(22px,2.4vw,28px)]"
        }`}
      >
        {title}
      </h3>
      {body && <p className="mt-3 max-w-sm text-[15px] text-ink-2 text-balance">{body}</p>}
      {action && <div className="mt-6 flex flex-wrap justify-center gap-3">{action}</div>}
    </div>
  );
}
