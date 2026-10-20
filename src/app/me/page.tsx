import { auth } from "@clerk/nextjs/server";
import { and, desc, eq, inArray, ne } from "drizzle-orm";
import Image from "next/image";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { EggGrowth } from "@/components/egg-growth";
import { Reveal } from "@/components/reveal";
import { db } from "@/db";
import {
  eventApplications,
  events,
  likes,
  projectEvents,
  projectParticipants,
  projects,
  users,
} from "@/db/schema";

export default async function MePage() {
  const { userId } = await auth.protect();

  const [me, led, contributed, applications] = await Promise.all([
    db.query.users.findFirst({ where: eq(users.id, userId) }),
    db
      .select()
      .from(projects)
      .where(eq(projects.launchLeadId, userId))
      .orderBy(desc(projects.createdAt)),
    db
      .select({ project: projects })
      .from(projectParticipants)
      .innerJoin(projects, eq(projectParticipants.projectId, projects.id))
      .where(
        and(
          eq(projectParticipants.userId, userId),
          ne(projects.launchLeadId, userId),
        ),
      ),
    db
      .select({ application: eventApplications, event: events })
      .from(eventApplications)
      .innerJoin(events, eq(eventApplications.eventId, events.id))
      .where(eq(eventApplications.userId, userId)),
  ]);

  const contributedProjects = contributed.map((r) => r.project);
  const myProjects = [
    ...led.map((p) => ({ ...p, role: "led" as const })),
    ...contributedProjects.map((p) => ({ ...p, role: "joined" as const })),
  ];
  const myProjectIds = myProjects.map((p) => p.id);

  const [eventLinks, likeRows] =
    myProjectIds.length > 0
      ? await Promise.all([
          db
            .select({ eventId: projectEvents.eventId })
            .from(projectEvents)
            .where(inArray(projectEvents.projectId, myProjectIds)),
          db
            .select({ projectId: likes.projectId })
            .from(likes)
            .where(inArray(likes.projectId, myProjectIds)),
        ])
      : [[], []];
  const hackCount = new Set(eventLinks.map((e) => e.eventId)).size;
  const totalLikes = likeRows.length;

  const avatar = me?.customAvatarUrl ?? me?.avatarUrl;
  const displayName = me?.name ?? "builder";

  return (
    <div className="flex min-h-screen flex-col bg-butter text-ink">
      <SiteHeader />
      <main className="mx-auto w-full max-w-2xl flex-1 px-[clamp(16px,4vw,56px)] py-16">
        <div className="relative rounded-2xl border border-ink-3 bg-cream p-6">
          <Link
            href="/me/edit"
            aria-label="Edit your egg"
            className="absolute right-5 top-5 flex h-9 w-9 items-center justify-center rounded-full border border-ink-3 text-ink-2 transition-colors hover:border-ink-2 hover:text-ink"
          >
            <svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.6">
              <path d="M13.5 3.5l3 3L6 17H3v-3L13.5 3.5Z" strokeLinejoin="round" />
            </svg>
          </Link>

          <div className="flex flex-wrap items-center gap-6">
            <div className="flex items-center gap-4">
              {avatar ? (
                <Image
                  src={avatar}
                  alt=""
                  width={72}
                  height={72}
                  className="h-[72px] w-[72px] rounded-full border border-ink-3 object-cover"
                />
              ) : (
                <div className="h-[72px] w-[72px] rounded-full border border-ink-3 bg-lav" />
              )}
              <div>
                <p className="font-mono text-xs uppercase tracking-[0.2em] text-ink-2">
                  your egg
                </p>
                <h1 className="font-display text-2xl font-medium">
                  {displayName}
                </h1>
                <p className="mt-1 max-w-xs text-sm text-ink-2">
                  {me?.bio ?? (
                    <Link href="/me/edit" className="underline hover:text-ink">
                      Add a bio →
                    </Link>
                  )}
                </p>
              </div>
            </div>

            <EggGrowth hackCount={hackCount} />
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-2 font-mono text-xs text-ink-2">
            <span className="rounded-full border border-ink-3 px-3 py-1">
              {led.length} led
            </span>
            <span className="rounded-full border border-ink-3 px-3 py-1">
              {contributedProjects.length} contributed
            </span>
            <span className="rounded-full border border-ink-3 px-3 py-1">
              ♥ {totalLikes} likes
            </span>
            {me?.linkedinUrl && (
              <a
                href={me.linkedinUrl}
                target="_blank"
                rel="noreferrer"
                aria-label="LinkedIn"
                className="flex h-7 w-7 items-center justify-center rounded-full border border-ink-3 transition-colors hover:border-ink-2 hover:bg-butter"
              >
                <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor">
                  <path d="M20.45 20.45h-3.55v-5.57c0-1.33-.03-3.04-1.85-3.04-1.86 0-2.14 1.45-2.14 2.94v5.67H9.36V9h3.41v1.56h.05c.47-.9 1.63-1.85 3.36-1.85 3.6 0 4.27 2.37 4.27 5.45v6.29ZM5.34 7.43a2.06 2.06 0 1 1 0-4.12 2.06 2.06 0 0 1 0 4.12ZM7.12 20.45H3.56V9h3.56v11.45Z" />
                </svg>
              </a>
            )}
          </div>
        </div>

        <section className="mt-12">
          <h2 className="font-display text-lg font-medium">your projects</h2>
          {myProjects.length === 0 ? (
            <p className="mt-3 text-ink-2">
              Nothing yet.{" "}
              <Link href="/projects/new" className="underline hover:text-ink">
                Submit your first →
              </Link>
            </p>
          ) : (
            <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2">
              {myProjects.map((p, i) => (
                <Reveal key={p.id} delay={(i % 3) * 0.1}>
                  <Link
                    href={`/projects/${p.slug}`}
                    style={{ ["--tilt" as string]: i % 2 === 0 ? "-1.5deg" : "1.5deg" }}
                    className="egg-card relative block overflow-hidden rounded-2xl border border-ink-3 bg-cream"
                  >
                    <span className="absolute right-3 top-3 z-10 rounded-full bg-ink px-3 py-1 font-mono text-[10px] uppercase tracking-wide text-cream">
                      {p.role}
                    </span>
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
                      <span className="mt-2 inline-block font-mono text-xs text-ink-2">
                        {p.status}
                      </span>
                    </div>
                  </Link>
                </Reveal>
              ))}
            </div>
          )}
        </section>

        {applications.length > 0 && (
          <section className="mt-12">
            <h2 className="font-display text-lg font-medium">your applications</h2>
            <ul className="mt-4 divide-y divide-ink-3">
              {applications.map(({ application, event }) => (
                <li
                  key={application.eventId}
                  className="flex items-center justify-between py-3"
                >
                  <Link href={`/events/${event.slug}`} className="hover:underline">
                    {event.title}
                  </Link>
                  <span className="font-mono text-xs text-ink-2">
                    {application.status}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
    </div>
  );
}
