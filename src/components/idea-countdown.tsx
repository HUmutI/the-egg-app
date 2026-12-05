"use client";

import { useEffect, useState } from "react";

/**
 * The big mm:ss the room watches during ideas and voting. It counts from the
 * time left as the server read it, so a phone with a wrong clock still shows
 * the right time, and it picks up a host's change on the page's next refresh.
 * At zero it says so and stays there; the hosts close the phase themselves.
 */
export function IdeaCountdown({ msLeft, label }: { msLeft: number; label: string }) {
  const [left, setLeft] = useState(msLeft);
  useEffect(() => {
    const end = Date.now() + msLeft;
    const id = setInterval(() => setLeft(end - Date.now()), 250);
    return () => clearInterval(id);
  }, [msLeft]);

  const seconds = Math.max(0, Math.ceil(left / 1000));
  const over = seconds === 0;
  const mm = Math.floor(seconds / 60);
  const ss = String(seconds % 60).padStart(2, "0");

  return (
    <div role="timer" aria-label={over ? "time's up" : `${label} ${mm} minutes ${ss} seconds`} className="flex flex-col items-start sm:items-end">
      <span className={`font-mono text-[10px] uppercase tracking-[0.14em] ${over ? "text-tomato" : "text-ink-2"}`}>
        {over ? "time's up" : label}
      </span>
      <span
        className={`mt-1 font-mono text-[44px] font-medium leading-none tracking-[-0.02em] tabular-nums sm:text-[52px] ${over ? "text-tomato" : "text-ink"}`}
        aria-hidden="true"
      >
        {mm}:{ss}
      </span>
    </div>
  );
}
