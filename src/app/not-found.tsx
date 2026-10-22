import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { HandEgg } from "@/components/hand-egg";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col bg-butter text-ink">
      <SiteHeader />
      <main className="flex flex-1 flex-col items-center justify-center px-[clamp(16px,4vw,56px)] py-20 text-center">
        <div className="relative mb-6">
          <HandEgg seed={404} fill="peach" size={72} shape={{ lean: 14, taper: 0.2 }} idle>
            <path d="M70 60l16 22-10 14 18 12-8 18" fill="none" stroke="var(--tomato)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          </HandEgg>
          <span className="hand absolute -right-4 top-0 w-max translate-x-full rotate-[10deg] text-2xl">oops</span>
        </div>
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-ink-2">
          404
        </p>
        <h1 className="mt-4 font-display text-[clamp(28px,5vw,48px)] font-medium leading-[1.1]">
          Cracked the wrong egg.
        </h1>
        <p className="mt-4 max-w-sm text-ink-2">
          Nothing here. Maybe it hasn&rsquo;t shipped yet.
        </p>
        <Link href="/" className="btn mt-8">
          back home →
        </Link>
      </main>
    </div>
  );
}
