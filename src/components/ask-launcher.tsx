"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { AskChat } from "@/components/ask-chat";

/**
 * "ask the egg", bottom right on every page: a pill that opens the agent in a
 * pop-up. The conversation lives in the root layout, so it carries across
 * pages while you click through the projects it links. Not on /ask itself.
 */
export function AskLauncher() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [opened, setOpened] = useState(false);
  if (pathname.startsWith("/ask")) return null;

  return (
    <>
      <div
        id="ask-panel"
        role="dialog"
        aria-label="Ask the egg"
        className={`${open ? "flex" : "hidden"} fixed inset-x-2 bottom-[84px] top-[max(12px,env(safe-area-inset-top))] z-50 flex-col overflow-hidden rounded-3xl border-2 border-ink bg-butter shadow-[6px_8px_0_var(--ink)] sm:inset-x-auto sm:right-6 sm:top-auto sm:h-[min(620px,calc(100vh-120px))] sm:w-[400px]`}
      >
        <div className="flex shrink-0 items-center justify-between border-b-2 border-ink bg-cream px-4 py-2.5">
          <p className="font-display text-lg font-medium">
            ask the egg <span aria-hidden="true">🥚</span>
          </p>
          <button type="button" onClick={() => setOpen(false)} className="btn btn--ghost btn--sm" aria-label="Close">
            ✕
          </button>
        </div>
        {/* mounted on first open, then kept: closing doesn't lose the conversation */}
        {opened && <AskChat variant="panel" />}
      </div>

      {/* the wrapper is what's fixed: .btn sets its own position */}
      <div className="fixed bottom-[max(16px,env(safe-area-inset-bottom))] right-4 z-50 sm:right-6">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="ask-panel"
        onClick={() => {
          setOpened(true);
          setOpen((o) => !o);
        }}
        className="btn gap-2 shadow-[4px_5px_0_var(--ink)]"
      >
        {open ? (
          "close"
        ) : (
          <>
            <span aria-hidden="true">🥚</span> ask the egg
          </>
        )}
      </button>
      </div>
    </>
  );
}
