import { Suspense } from "react";
import { Show, SignInButton, UserButton } from "@clerk/nextjs";
import Image from "next/image";
import Link from "next/link";

function AuthSlot() {
  return (
    <>
      <Show when="signed-out">
        <SignInButton mode="modal">
          <button className="rounded-full border border-ink-3 px-4 py-2 font-mono text-xs tracking-wide transition-colors hover:border-ink-2 hover:bg-cream">
            sign in
          </button>
        </SignInButton>
      </Show>
      <Show when="signed-in">
        <Link
          href="/me"
          className="rounded-full border border-ink-3 px-4 py-2 font-mono text-xs tracking-wide transition-colors hover:border-ink-2 hover:bg-cream"
        >
          your egg
        </Link>
        <UserButton />
      </Show>
    </>
  );
}

export function SiteHeader() {
  return (
    <header className="flex h-[72px] items-center justify-between px-[clamp(16px,4vw,56px)]">
      <Link
        href="/"
        className="flex items-center gap-2 font-display text-[22px] font-medium tracking-tight"
      >
        <Image src="/favicon.svg" alt="" width={24} height={24} />
        the egg <span className="text-ink-2 font-mono text-sm">/ app</span>
      </Link>
      <div className="flex items-center gap-3">
        <Suspense
          fallback={<div className="h-9 w-20 rounded-full bg-ink-3/30" />}
        >
          <AuthSlot />
        </Suspense>
      </div>
    </header>
  );
}
