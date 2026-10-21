import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { HeroEgg } from "@/components/hero-egg";
import { WordReveal, PopIn } from "@/components/word-reveal";
import { getCurrentEvent } from "@/lib/events";

export const revalidate = 60;

function formatNext(event: NonNullable<Awaited<ReturnType<typeof getCurrentEvent>>>) {
  const date = new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "Europe/Istanbul",
  })
    .format(event.startsAt)
    .toUpperCase();
  const time = new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Istanbul",
  }).format(event.startsAt);
  return event.location ? `NEXT: ${date}, ${time} · ${event.location.toUpperCase()}` : `NEXT: ${date}, ${time}`;
}

export default async function Home() {
  const event = await getCurrentEvent();

  return (
    <div className="flex min-h-screen flex-col bg-butter text-ink">
      <SiteHeader />

      <main className="flex flex-1 flex-col items-center justify-center px-[clamp(16px,4vw,56px)] py-20 text-center">
        <div className="relative">
          <HeroEgg />
          <span className="hand pointer-events-none absolute -right-14 top-0 rotate-[12deg] text-2xl sm:-right-20">
            fresh!
          </span>
        </div>
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-ink-2">
          {event ? formatNext(event) : "every other sunday"}
        </p>
        <h1 className="mt-4 max-w-2xl font-display text-[clamp(32px,6vw,64px)] font-medium leading-[1.05]">
          <WordReveal>Don&rsquo;t pitch it.</WordReveal>{" "}
          <PopIn>
            <mark className="rounded bg-yolk px-2 text-ink">Ship it.</mark>
          </PopIn>
        </h1>
        <p className="mt-6 max-w-md text-ink-2">
          Submit a project, log the build as it happens, show up Sunday and
          demo it. One room, one plate of pizza, two weeks at a time.
        </p>

        <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
          {event && (
            <Link
              href={`/events/${event.slug}`}
              className="rounded-full bg-ink px-6 py-3 font-mono text-sm text-cream transition-transform hover:scale-[1.03]"
            >
              {event.title} →
            </Link>
          )}
          <Link
            href="/projects"
            className="rounded-full border border-ink-3 px-6 py-3 font-mono text-sm transition-colors hover:border-ink-2 hover:bg-cream"
          >
            browse projects
          </Link>
        </div>
      </main>

      <footer className="px-[clamp(16px,4vw,56px)] py-8 text-center font-hand text-xl text-ink-2">
        hişt — this part&rsquo;s still being built.
      </footer>
    </div>
  );
}
