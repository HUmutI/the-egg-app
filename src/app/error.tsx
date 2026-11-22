"use client";

import { SiteHeader } from "@/components/site-header";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-butter text-ink">
      <SiteHeader />
      <main className="flex flex-1 flex-col items-center justify-center px-[clamp(16px,4vw,56px)] py-20 text-center">
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-ink-2">
          oops
        </p>
        <h1 className="mt-4 font-display text-[clamp(28px,5vw,48px)] font-medium leading-[1.1]">
          That one broke.
        </h1>
        <p className="mt-4 max-w-sm text-ink-2">
          Something went wrong on our end, not yours.
        </p>
        {/* What actually broke, so a screenshot of this page is enough to fix it. */}
        <p className="mt-3 max-w-md break-words font-mono text-xs text-ink-2">
          {error.digest ? `ref ${error.digest}` : error.message}
        </p>
        <button onClick={() => reset()} className="btn mt-8">
          try again
        </button>
      </main>
    </div>
  );
}
