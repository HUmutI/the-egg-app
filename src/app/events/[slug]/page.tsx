import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { eventApplications, events, likes, projectEvents, projects } from "@/db/schema";
import { SiteHeader } from "@/components/site-header";
import { Reveal } from "@/components/reveal";
import { WordReveal } from "@/components/word-reveal";
import { applyToEvent, toggleLike } from "./actions";

export const revalidate = 30;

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

const PITCH_COPY: Record<string, string> = {
  NOT_STARTED: "Pitch round hasn't started.",
  SUBMISSIONS_OPEN: "Still building — pitch round opens once submissions close.",
  SUBMISSIONS_CLOSED: "Submissions are closed. Voting opens soon.",
  VOTING: "Voting is open.",
  RESULTS: "Voting's closed — here's what won.",
};

const SUBMIT_LABEL: Record<string, string> = {
  NOT_STARTED: "submissions open on the day",
  SUBMISSIONS_OPEN: "submit a project →",
  SUBMISSIONS_CLOSED: "submissions closed",
  VOTING: "submissions closed",
  RESULTS: "submissions closed",
};

export default async function EventPage({
  params,
  searchParams,
}: PageProps<"/events/[slug]">) {
  const { slug } = await params;
  const sp = await searchParams;
  const tab = typeof sp.tab === "string" ? sp.tab : "info";

  const event = await db.query.events.findFirst({
    where: eq(events.slug, slug),
  });
  if (!event) notFound();

  const { userId } = await auth();

  const attached = await db
    .select({ project: projects })
    .from(projectEvents)
    .innerJoin(projects, eq(projectEvents.projectId, projects.id))
    .where(eq(projectEvents.eventId, event.id));

  const eventProjects = attached
    .map((r) => r.project)
    .filter((p) => p.status === "APPROVED");

  const projectIds = eventProjects.map((p) => p.id);
  const allLikes =
    projectIds.length > 0
      ? await db.select().from(likes).where(inArray(likes.projectId, projectIds))
      : [];

  const likeCounts = new Map<string, number>();
  const likedByMe = new Set<string>();
  for (const l of allLikes) {
    likeCounts.set(l.projectId, (likeCounts.get(l.projectId) ?? 0) + 1);
    if (l.userId === userId) likedByMe.add(l.projectId);
  }

  const myApplication = userId
    ? await db.query.eventApplications.findFirst({
        where: and(
          eq(eventApplications.eventId, event.id),
          eq(eventApplications.userId, userId),
        ),
      })
    : null;

  const applyLabel = myApplication
    ? myApplication.status === "APPROVED"
      ? "you're in ✓"
      : myApplication.status === "WAITLISTED"
        ? "waitlisted"
        : myApplication.status === "REJECTED"
          ? "application closed"
          : "application sent ✓"
    : !event.applicationsOpen
      ? "apply — opens soon"
      : event.applicationMode === "OPEN"
        ? "apply"
        : "apply for a spot";

  const tabs = [
    { key: "info", label: "info" },
    { key: "projects", label: "projects" },
    { key: "pitch", label: "pitch" },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-butter text-ink">
      <SiteHeader />

      <main className="mx-auto w-full max-w-3xl flex-1 px-[clamp(16px,4vw,56px)] py-16">
        <Reveal>
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-ink-2">
            {formatDate(event.startsAt)}
          </p>
          <h1 className="mt-3 font-display text-[clamp(32px,6vw,56px)] font-medium leading-[1.05]">
            <WordReveal>{event.title}</WordReveal>
          </h1>
          {event.description && (
            <p className="mt-6 max-w-xl text-lg text-ink-2">
              {event.description}
            </p>
          )}
        </Reveal>

        <div className="mt-10 flex flex-wrap gap-3">
          <form action={applyToEvent}>
            <input type="hidden" name="eventSlug" value={slug} />
            <button
              type="submit"
              disabled={!event.applicationsOpen || !!myApplication}
              className="rounded-full bg-ink px-6 py-3 font-mono text-sm text-cream transition-transform enabled:hover:scale-[1.03] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {applyLabel}
            </button>
          </form>
          {event.pitchPhase === "SUBMISSIONS_OPEN" ? (
            <Link
              href="/projects/new"
              className="rounded-full border border-ink-3 px-6 py-3 font-mono text-sm transition-colors hover:border-ink-2 hover:bg-cream"
            >
              {SUBMIT_LABEL[event.pitchPhase]}
            </Link>
          ) : (
            <span className="cursor-not-allowed rounded-full border border-ink-3 px-6 py-3 font-mono text-sm text-ink-2 opacity-60">
              {SUBMIT_LABEL[event.pitchPhase]}
            </span>
          )}
        </div>

        <nav className="mt-16 flex gap-6 border-b border-ink-3 font-mono text-sm">
          {tabs.map((t) => (
            <Link
              key={t.key}
              href={t.key === "info" ? `/events/${slug}` : `/events/${slug}?tab=${t.key}`}
              className={
                t.key === tab
                  ? "border-b-2 border-ink pb-3 font-medium"
                  : "pb-3 text-ink-2 transition-colors hover:text-ink"
              }
            >
              {t.label}
            </Link>
          ))}
        </nav>

        {tab === "info" && (
          <section className="mt-8 space-y-6">
            <div>
              <p className="font-mono text-xs uppercase tracking-[0.2em] text-ink-2">
                when
              </p>
              <p className="mt-1 text-ink-2">
                Sunday. Doors around noon, demos in the evening, pizza
                somewhere in between.
              </p>
            </div>
            {event.location && (
              <div>
                <p className="font-mono text-xs uppercase tracking-[0.2em] text-ink-2">
                  where
                </p>
                <p className="mt-1 text-ink-2">{event.location}</p>
              </div>
            )}
            <div>
              <p className="font-mono text-xs uppercase tracking-[0.2em] text-ink-2">
                who
              </p>
              <p className="mt-1 text-ink-2">
                Builders — anyone who comes to make, not to watch.
              </p>
            </div>
            <div>
              <p className="font-mono text-xs uppercase tracking-[0.2em] text-ink-2">
                how it works
              </p>
              <p className="mt-1 text-ink-2">
                Submit a project, log the build as you go, show it off at the
                end of the day. Projects attached to this event are eligible
                for the pitch round once voting opens.
              </p>
            </div>
          </section>
        )}

        {tab === "projects" && (
          <section className="mt-8">
            {eventProjects.length === 0 ? (
              <p className="text-ink-2">Nothing submitted yet. Be first →</p>
            ) : (
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                {eventProjects.map((p, i) => (
                  <Reveal key={p.id} delay={(i % 3) * 0.1}>
                    <Link
                      href={`/projects/${p.slug}`}
                      style={{ ["--tilt" as string]: i % 2 === 0 ? "-1.5deg" : "1.5deg" }}
                      className="egg-card block overflow-hidden rounded-2xl border border-ink-3 bg-cream"
                    >
                      <div className="aspect-[3/2] w-full bg-lav">
                        {p.thumbnailUrl && (
                          <Image
                            src={p.thumbnailUrl}
                            alt={p.title}
                            width={400}
                            height={267}
                            className="h-full w-full object-cover"
                          />
                        )}
                      </div>
                      <div className="p-5">
                        <h3 className="font-display text-lg font-medium">
                          {p.title}
                        </h3>
                        <p className="mt-1 line-clamp-2 text-sm text-ink-2">
                          {p.preview}
                        </p>
                      </div>
                    </Link>
                  </Reveal>
                ))}
              </div>
            )}
          </section>
        )}

        {tab === "pitch" && (
          <section className="mt-8">
            <p className="font-mono text-sm text-ink-2">
              {PITCH_COPY[event.pitchPhase]}
            </p>

            {event.pitchPhase === "VOTING" || event.pitchPhase === "RESULTS" ? (
              <ol className="mt-6 space-y-3">
                {eventProjects
                  .slice()
                  .sort(
                    (a, b) =>
                      (likeCounts.get(b.id) ?? 0) - (likeCounts.get(a.id) ?? 0),
                  )
                  .map((p) => (
                    <li
                      key={p.id}
                      className="flex items-center justify-between rounded-xl border border-ink-3 bg-cream px-5 py-4"
                    >
                      <Link href={`/projects/${p.slug}`} className="font-medium">
                        {p.title}
                      </Link>
                      {event.pitchPhase === "VOTING" ? (
                        <form action={toggleLike} className="flex items-center gap-2">
                          <input type="hidden" name="projectSlug" value={p.slug} />
                          <input type="hidden" name="eventSlug" value={slug} />
                          <button
                            type="submit"
                            className={
                              likedByMe.has(p.id)
                                ? "rounded-full bg-tomato px-4 py-2 font-mono text-xs text-cream"
                                : "rounded-full border border-ink-3 px-4 py-2 font-mono text-xs transition-colors hover:border-ink-2"
                            }
                          >
                            ♥ {likeCounts.get(p.id) ?? 0}
                          </button>
                        </form>
                      ) : (
                        <span className="font-mono text-xs text-ink-2">
                          ♥ {likeCounts.get(p.id) ?? 0}
                        </span>
                      )}
                    </li>
                  ))}
              </ol>
            ) : (
              eventProjects.length > 0 && (
                <p className="mt-4 text-ink-2">
                  {eventProjects.length} project
                  {eventProjects.length === 1 ? "" : "s"} entered so far.
                </p>
              )
            )}
          </section>
        )}
      </main>
    </div>
  );
}
