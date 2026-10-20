const STAGES = [
  { label: "fresh", caption: "hasn't shipped yet" },
  { label: "cracking", caption: "1 Sunday shipped" },
  { label: "hatching", caption: "2 Sundays shipped" },
  { label: "hatched", caption: "3 Sundays shipped" },
  { label: "veteran", caption: "4+ Sundays shipped" },
] as const;

const SHELL =
  "M100 4C150 4 196 92 196 162c0 58-42 94-96 94S4 220 4 162C4 92 50 4 100 4Z";

/**
 * Your egg grows with you — one stage per Sunday you've actually shipped
 * something at. `hackCount` is the number of distinct events a user has a
 * project attached to (led or joined), clamped to the stages we draw.
 */
export function EggGrowth({ hackCount }: { hackCount: number }) {
  const stage = Math.min(hackCount, STAGES.length - 1);
  const { label, caption } = STAGES[stage];

  return (
    <div className="flex flex-col items-center gap-2">
      <svg viewBox="-10 -10 216 280" width="96" height="124" aria-hidden="true">
        {stage === 0 && (
          <path d={SHELL} className="fill-butter stroke-ink-3" strokeWidth="10" />
        )}

        {stage === 1 && (
          <>
            <path d={SHELL} className="fill-butter stroke-ink" strokeWidth="10" />
            <path
              d="M86 30 L100 70 L80 96 L106 128"
              className="fill-none stroke-tomato"
              strokeWidth="5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </>
        )}

        {stage === 2 && (
          <>
            <path d={SHELL} className="fill-butter stroke-ink" strokeWidth="10" />
            <path
              d="M86 30 L100 70 L80 96 L106 128"
              className="fill-none stroke-tomato"
              strokeWidth="5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="100" cy="168" r="44" className="fill-yolk stroke-ink" strokeWidth="8" />
            <circle cx="84" cy="158" r="4" className="fill-ink" />
            <circle cx="116" cy="158" r="4" className="fill-ink" />
          </>
        )}

        {stage >= 3 && (
          <>
            <path
              d="M4 190C4 150 40 180 100 180S196 150 196 190C196 230 154 256 100 256S4 230 4 190Z"
              className="fill-cream stroke-ink"
              strokeWidth="8"
            />
            <circle cx="100" cy="110" r="80" className="fill-yolk stroke-ink" strokeWidth="9" />
            <circle cx="76" cy="96" r="6" className="fill-ink" />
            <circle cx="124" cy="96" r="6" className="fill-ink" />
            <path
              d="M94 118 Q100 126 106 118"
              className="fill-none stroke-ink"
              strokeWidth="4"
              strokeLinecap="round"
            />
            {stage >= 4 && (
              <>
                <path d="M30 40 L36 54 L50 58 L36 62 L30 76 L24 62 L10 58 L24 54 Z" className="fill-tomato" />
                <path d="M172 60 L176 70 L186 74 L176 78 L172 88 L168 78 L158 74 L168 70 Z" className="fill-mint-deep" />
              </>
            )}
          </>
        )}
      </svg>
      <p className="font-mono text-[11px] uppercase tracking-[0.15em] text-ink-2">
        {label}
      </p>
      <p className="font-mono text-[10px] text-ink-3">{caption}</p>
    </div>
  );
}
