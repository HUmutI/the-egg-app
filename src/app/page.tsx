import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { HeroScene } from "@/components/hero-scene";
import { WordReveal, PopIn } from "@/components/word-reveal";
import { Reveal } from "@/components/reveal";
import { HandEgg } from "@/components/hand-egg";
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

const STEPS = [
  {
    n: "01",
    title: "Submit",
    body: "One per team: a name, one line, the repo, a screenshot. Before you go up to pitch.",
    fill: "lav" as const,
    note: "half-baked is fine",
  },
  {
    n: "02",
    title: "Log it",
    body: "A running devlog on your project page. What broke, what worked, what you'd do with one more hour.",
    fill: "mint" as const,
    note: "the crack",
  },
  {
    n: "03",
    title: "Demo",
    body: "Three minutes to show it, two for questions, everybody claps. Then the room votes — hearts, not scores.",
    fill: "yolk" as const,
    note: "hatch!",
  },
];

export default async function Home() {
  const event = await getCurrentEvent();

  return (
    <div className="flex min-h-screen flex-col bg-butter text-ink">
      <SiteHeader />

      <main className="flex flex-1 flex-col items-center px-[clamp(16px,4vw,56px)] pb-16 pt-16 text-center sm:pt-20">
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-ink-2">
          {event ? formatNext(event) : "every other sunday"}
        </p>
        <h1 className="mt-4 max-w-2xl font-display text-[clamp(36px,6.4vw,68px)] font-medium leading-[1.02]">
          <WordReveal>Pitch it.</WordReveal>{" "}
          <PopIn className="relative">
            <mark className="rounded bg-yolk px-2 text-ink">Ship it.</mark>
            <span className="hand pointer-events-none absolute right-0 top-full mt-1 whitespace-nowrap rotate-[-7deg] text-xl font-normal tracking-normal sm:-right-10 sm:text-3xl">
              same Sunday.
            </span>
          </PopIn>
        </h1>

        <HeroScene className="mt-10 w-[min(100%,440px)] sm:mt-12" />

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          {event && (
            <Link href={`/events/${event.slug}`} className="btn">
              {event.title} →
            </Link>
          )}
          <Link href="/projects" className="btn btn--ghost">
            browse projects
          </Link>
        </div>

        <Reveal className="mt-24 w-full max-w-4xl sm:mt-32">
          <div className="flex items-baseline justify-between gap-4 border-t border-ink pt-4 text-left">
            <p className="font-mono text-xs uppercase tracking-[0.2em] text-ink-2">how a Sunday ships</p>
            <p className="hidden font-display text-base italic text-ink-2 sm:block">
              three steps, roughly in that order
            </p>
          </div>
          <ol className="mt-8 grid grid-cols-1 gap-x-8 gap-y-10 text-left sm:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s.n} className="relative">
                <div className="relative flex h-24 items-end">
                  <HandEgg seed={31 + i * 5} fill={s.fill} size={56} shape={{ lean: i % 2 ? 6 : -5 }} idle />
                  <span className="hand absolute bottom-1 left-[72px] rotate-[-6deg] text-xl">{s.note}</span>
                </div>
                <p className="mt-4 font-mono text-xs uppercase tracking-[0.2em] text-ink-2">{s.n}</p>
                <h2 className="mt-1 font-display text-2xl font-medium italic">{s.title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-ink-2">{s.body}</p>
              </li>
            ))}
          </ol>
        </Reveal>
      </main>

      <footer className="px-[clamp(16px,4vw,56px)] py-8 text-center font-hand text-xl text-ink-2">
        hişt — this part&rsquo;s still being built.
      </footer>
    </div>
  );
}
