import Link from "next/link";
import { desc, eq, inArray } from "drizzle-orm";
import { SiteHeader } from "@/components/site-header";
import { Reveal } from "@/components/reveal";
import { EmptyState } from "@/components/empty-state";
import { ProjectCard, Chip } from "@/components/project-card";
import { db } from "@/db";
import { likes, projects } from "@/db/schema";
import { getCurrentEvent } from "@/lib/events";

export const revalidate = 30;

export default async function ProjectsIndex() {
  const [list, event] = await Promise.all([
    db
      .select()
      .from(projects)
      .where(eq(projects.status, "APPROVED"))
      .orderBy(desc(projects.createdAt)),
    getCurrentEvent(),
  ]);

  const likeRows =
    list.length > 0
      ? await db
          .select({ projectId: likes.projectId })
          .from(likes)
          .where(inArray(likes.projectId, list.map((p) => p.id)))
      : [];
  const likeCounts = new Map<string, number>();
  for (const l of likeRows) likeCounts.set(l.projectId, (likeCounts.get(l.projectId) ?? 0) + 1);

  const submissionsOpen = event?.pitchPhase === "SUBMISSIONS_OPEN";

  return (
    <div className="flex min-h-screen flex-col bg-butter text-ink">
      <SiteHeader />
      <main className="mx-auto w-full max-w-5xl flex-1 px-[clamp(16px,4vw,56px)] py-12 sm:py-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.2em] text-ink-2">the feed</p>
            <h1 className="mt-3 font-display text-[clamp(32px,5vw,52px)] font-medium leading-[1.05]">
              Everything shipped so far.
            </h1>
          </div>
          {list.length > 0 && (
            <p className="font-display text-lg italic text-ink-2">
              {list.length} project{list.length === 1 ? "" : "s"}, and counting
            </p>
          )}
        </div>

        {list.length === 0 ? (
          <div className="mt-10">
            <EmptyState
              note="this could be you"
              title={<>Nobody&rsquo;s shipped yet. The carton&rsquo;s empty.</>}
              body={
                submissionsOpen
                  ? "Submissions are open right now. Be the first egg in."
                  : event
                    ? `The first projects land on the day — ${event.title}. Until then, nothing to see, which is kind of the point.`
                    : "The first Sunday hasn't been scheduled yet."
              }
              action={
                submissionsOpen ? (
                  <Link href="/projects/new" className="btn">
                    submit a project →
                  </Link>
                ) : event ? (
                  <Link href={`/events/${event.slug}`} className="btn btn--ghost">
                    {event.title} →
                  </Link>
                ) : null
              }
            />
          </div>
        ) : (
          <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((p, i) => (
              <Reveal key={p.id} delay={(i % 3) * 0.1}>
                <ProjectCard
                  project={p}
                  index={i}
                  meta={<Chip tone="ghost">♥ {likeCounts.get(p.id) ?? 0}</Chip>}
                />
              </Reveal>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
