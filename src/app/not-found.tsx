import Link from "next/link";
import { SiteHeader } from "@/components/site-header";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col bg-butter text-ink">
      <SiteHeader />
      <main className="flex flex-1 flex-col items-center justify-center px-[clamp(16px,4vw,56px)] py-20 text-center">
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-ink-2">
          404
        </p>
        <h1 className="mt-4 font-display text-[clamp(28px,5vw,48px)] font-medium leading-[1.1]">
          Cracked the wrong egg.
        </h1>
        <p className="mt-4 max-w-sm text-ink-2">
          Nothing here. Maybe it hasn&rsquo;t shipped yet.
        </p>
        <Link
          href="/"
          className="mt-8 rounded-full bg-ink px-6 py-3 font-mono text-sm text-cream transition-transform hover:scale-[1.03]"
        >
          back home →
        </Link>
      </main>
    </div>
  );
}
