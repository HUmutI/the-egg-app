export const STAGES = [
  { label: "fresh", caption: "hasn't shipped yet" },
  { label: "cracking", caption: "1 Sunday shipped" },
  { label: "hatching", caption: "2 Sundays shipped" },
  { label: "hatched", caption: "3 Sundays shipped" },
  { label: "veteran", caption: "4+ Sundays shipped" },
] as const;

export function eggStage(hackCount: number) {
  return Math.min(Math.max(hackCount, 0), STAGES.length - 1);
}

/** The five stages as a small rail, the current one lit. */
export function StageRail({ hackCount }: { hackCount: number }) {
  const stage = eggStage(hackCount);
  return (
    <ol className="flex items-center gap-1.5" aria-label="growth stages">
      {STAGES.map((s, i) => {
        const done = i < stage;
        const now = i === stage;
        return (
          <li key={s.label} className="flex items-center gap-1.5">
            <span
              title={`${s.label} — ${s.caption}`}
              className={`block h-3.5 w-3 rounded-[50%_50%_50%_50%/60%_60%_40%_40%] border transition-transform ${
                now
                  ? "scale-125 border-ink bg-yolk"
                  : done
                    ? "border-ink bg-mint"
                    : "border-ink-3 bg-cream"
              }`}
            />
            {i < STAGES.length - 1 && (
              <span className={`h-px w-3 ${done ? "bg-ink" : "bg-ink-3"}`} />
            )}
          </li>
        );
      })}
    </ol>
  );
}
