import { Suspense } from "react";
import { Show, SignInButton, UserButton } from "@clerk/nextjs";
import Link from "next/link";

function AuthSlot() {
  return (
    <>
      <Show when="signed-out">
        <SignInButton mode="modal">
          <button className="btn btn--ghost btn--sm">sign in</button>
        </SignInButton>
      </Show>
      <Show when="signed-in">
        <Link href="/me" className="btn btn--ghost btn--sm max-sm:px-3!">
          <EggMark size={14} />
          <span className="hidden sm:inline">your egg</span>
          <span className="sm:hidden">me</span>
        </Link>
        <UserButton />
      </Show>
    </>
  );
}

function EggMark({ size = 22 }: { size?: number }) {
  return (
    <svg viewBox="-8 -8 216 276" width={size} height={size} aria-hidden="true" className="egg-tilt">
      <path
        d="M100 4C150 4 196 92 196 162c0 58-42 94-96 94S4 220 4 162C4 92 50 4 100 4Z"
        fill="#fdf3d7"
        stroke="#2a1b2e"
        strokeWidth={14}
      />
      <circle cx={100} cy={168} r={50} fill="#ffc531" stroke="#2a1b2e" strokeWidth={12} />
    </svg>
  );
}

export function SiteHeader() {
  return (
    <header className="flex h-[72px] items-center justify-between gap-3 px-[clamp(16px,4vw,56px)]">
      <Link
        href="/"
        className="flex shrink-0 items-center gap-2 whitespace-nowrap font-display text-[20px] font-semibold tracking-tight sm:gap-2.5 sm:text-[22px]"
      >
        <EggMark />
        the egg
        <span className="ml-0.5 hidden font-mono text-xs font-normal uppercase tracking-[0.12em] text-ink-2 sm:inline">
          / app
        </span>
      </Link>
      {/* On a phone the row is logo, two links, "me" and the picture: nothing in it may wrap or it breaks mid-word. */}
      <div className="flex shrink-0 items-center gap-1 sm:gap-3">
        <Link
          href="/projects"
          className="whitespace-nowrap rounded-full px-2 py-2 font-sans text-sm font-medium text-ink-2 transition-colors hover:bg-cream hover:text-ink sm:px-3"
        >
          projects
        </Link>
        {/* the agent shows up in the nav once it has a key (lib/agent) */}
        {process.env.ANTHROPIC_API_KEY && <Link
          href="/ask"
          className="whitespace-nowrap rounded-full px-2 py-2 font-sans text-sm font-medium text-ink-2 transition-colors hover:bg-cream hover:text-ink sm:px-3"
        >
          ask
        </Link>}
        <Suspense fallback={<div className="h-9 w-20 rounded-full bg-ink-3/30" />}>
          <AuthSlot />
        </Suspense>
      </div>
    </header>
  );
}
