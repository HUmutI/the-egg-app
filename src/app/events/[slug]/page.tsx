import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { events } from "@/db/schema";
import { SiteHeader } from "@/components/site-header";

export const revalidate = 60;

function formatDate(d: Date) {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Europe/Istanbul",
  }).format(d);
}

export default async function EventPage({
  params,
}: PageProps<"/events/[slug]">) {
  const { slug } = await params;

  const event = await db.query.events.findFirst({
    where: eq(events.slug, slug),
  });

  if (!event) notFound();

  const applyLabel = !event.applicationsOpen
    ? "apply — opens soon"
    : event.applicationMode === "OPEN"
      ? "apply"
      : "apply — reviewed";

  return (
    <div className="flex min-h-screen flex-col bg-butter text-ink">
      <SiteHeader />

      <main className="mx-auto w-full max-w-3xl flex-1 px-[clamp(16px,4vw,56px)] py-16">
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-ink-2">
          {formatDate(event.startsAt)}
        </p>
        <h1 className="mt-3 font-display text-[clamp(32px,6vw,56px)] font-medium leading-[1.05]">
          {event.title}
        </h1>
        {event.description && (
          <p className="mt-6 max-w-xl text-lg text-ink-2">
            {event.description}
          </p>
        )}

        <div className="mt-10 flex flex-wrap gap-3">
          <button
            disabled={!event.applicationsOpen}
            className="rounded-full bg-ink px-6 py-3 font-mono text-sm text-cream transition-transform enabled:hover:scale-[1.03] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {applyLabel}
          </button>
          <Link
            href="/projects/new"
            className="rounded-full border border-ink-3 px-6 py-3 font-mono text-sm transition-colors hover:border-ink-2 hover:bg-cream"
          >
            submit a project →
          </Link>
        </div>

        <nav className="mt-16 flex gap-6 border-b border-ink-3 font-mono text-sm">
          <span className="border-b-2 border-ink pb-3 font-medium">info</span>
          <span className="pb-3 text-ink-2">projects</span>
          <span className="pb-3 text-ink-2">pitch</span>
        </nav>

        <section className="mt-8 space-y-4 text-ink-2">
          <p>
            <strong className="text-ink">When.</strong> Sunday. Doors around
            noon, demos in the evening, pizza somewhere in between.
          </p>
          <p>
            <strong className="text-ink">Who.</strong> Builders — anyone who
            comes to make, not to watch.
          </p>
          <p>
            <strong className="text-ink">How it works.</strong> Submit a
            project, log the build as you go, show it off at the end of the
            day. Projects attached to this event are eligible for the pitch
            round once voting opens.
          </p>
        </section>
      </main>

      <footer className="px-[clamp(16px,4vw,56px)] py-8 text-center font-hand text-xl text-ink-2">
        hişt — projects &amp; pitch tabs land next.
      </footer>
    </div>
  );
}
