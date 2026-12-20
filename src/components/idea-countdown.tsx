"use client";

import { useEffect, useState } from "react";

/** The last stretch, when the clock turns red. */
const WARN_SECONDS = 60;

/**
 * The clock the room watches during ideas and voting, spelled out: "7 min 36
 * sec", red for the last minute, then "Time's up". It counts from the time
 * left as the server read it, so a phone with a wrong clock still shows the
 * right time, and picks up a host's change on the page's next refresh. At
 * zero it stays there; the hosts close the phase themselves.
 */
export function IdeaCountdown({
  msLeft,
  label,
  phase,
  big = false,
}: {
  msLeft: number;
  label: string;
  phase: string;
  /** The submissions clock: centred and big enough to read from the back of the room. */
  big?: boolean;
}) {
  const [left, setLeft] = useState(msLeft);
  useEffect(() => {
    const end = Date.now() + msLeft;
    const id = setInterval(() => setLeft(end - Date.now()), 250);
    return () => clearInterval(id);
  }, [msLeft]);

  const seconds = Math.max(0, Math.ceil(left / 1000));
  const over = seconds === 0;
  const warn = seconds <= WARN_SECONDS;
  const min = Math.floor(seconds / 60);
  const sec = seconds % 60;

  const NUM = big
    ? "font-mono text-[72px] font-medium leading-none tracking-[-0.03em] tabular-nums sm:text-[112px]"
    : "font-mono text-[44px] font-medium leading-none tracking-[-0.03em] tabular-nums sm:text-[52px]";
  const UNIT = big
    ? "ml-1.5 mr-5 text-[20px] font-medium last:mr-0 sm:text-[28px]"
    : "ml-1 mr-3 text-[15px] font-medium last:mr-0 sm:text-[17px]";

  return (
    <div
      role="timer"
      aria-label={over ? "time's up" : `${label} ${min} minutes ${sec} seconds`}
      className={`flex flex-col ${big ? "items-center" : "items-start sm:items-end"} ${warn ? "text-tomato" : "text-ink"}`}
    >
      <span className={`font-mono ${big ? "text-xs" : "text-[10px]"} uppercase tracking-[0.14em] ${warn ? "" : "text-ink-2"}`}>{over ? phase : label}</span>
      {over ? (
        <span className={`mt-1.5 font-display font-medium leading-none ${big ? "text-[64px] sm:text-[96px]" : "text-[40px] sm:text-[48px]"}`}>Time&rsquo;s up</span>
      ) : (
        <span className="mt-1.5 flex items-baseline" aria-hidden="true">
          {min > 0 && (
            <>
              <span className={NUM}>{min}</span>
              <span className={UNIT}>min</span>
            </>
          )}
          <span className={`${NUM} inline-block min-w-[2ch] text-right`}>{sec}</span>
          <span className={UNIT}>sec</span>
        </span>
      )}
    </div>
  );
}
