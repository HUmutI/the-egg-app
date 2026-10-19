import { auth, currentUser } from "@clerk/nextjs/server";
import { and, desc, eq, ne } from "drizzle-orm";
import Image from "next/image";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { db } from "@/db";
import { eventApplications, events, projectParticipants, projects } from "@/db/schema";

export default async function MePage() {
  const { userId } = await auth.protect();
  const user = await currentUser();

  const [led, contributed, applications] = await Promise.all([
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

  return (
    <div className="flex min-h-screen flex-col bg-butter text-ink">
      <SiteHeader />
      <main className="mx-auto w-full max-w-2xl flex-1 px-[clamp(16px,4vw,56px)] py-16">
        <div className="flex items-center gap-4">
          {user?.imageUrl && (
            <Image
              src={user.imageUrl}
              alt=""
              width={64}
              height={64}
              className="rounded-full border border-ink-3"
            />
          )}
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.2em] text-ink-2">
              your egg
            </p>
            <h1 className="font-display text-2xl font-medium">
              {user?.firstName ?? user?.username ?? "builder"}
            </h1>
          </div>
        </div>

        <div className="mt-6 flex gap-6 font-mono text-xs text-ink-2">
          <span>{led.length} led</span>
          <span>{contributedProjects.length} contributed</span>
        </div>

        <section className="mt-12">
          <h2 className="font-display text-lg font-medium">your projects</h2>
          {led.length === 0 ? (
            <p className="mt-3 text-ink-2">
              Nothing yet.{" "}
              <Link href="/projects/new" className="underline hover:text-ink">
                Submit your first →
              </Link>
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-ink-3">
              {led.map((p) => (
                <li key={p.id} className="flex items-center justify-between py-3">
                  <Link href={`/projects/${p.slug}`} className="hover:underline">
                    {p.title}
                  </Link>
                  <span className="font-mono text-xs text-ink-2">{p.status}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {contributedProjects.length > 0 && (
          <section className="mt-12">
            <h2 className="font-display text-lg font-medium">contributed to</h2>
            <ul className="mt-4 divide-y divide-ink-3">
              {contributedProjects.map((p) => (
                <li key={p.id} className="py-3">
                  <Link href={`/projects/${p.slug}`} className="hover:underline">
                    {p.title}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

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
