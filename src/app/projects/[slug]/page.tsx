import { DemoVideo } from "@/components/demo-video";
import { VIDEO_MAX_LABEL } from "@/lib/video";
import Link from "next/link";
import Image from "next/image";
import { auth } from "@clerk/nextjs/server";
import { desc, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/site-header";
import { EmptyState } from "@/components/empty-state";
import { SubmitButton } from "@/components/submit-button";
import { Chip } from "@/components/project-card";
import { TeamList } from "@/components/team-avatars";
import { db } from "@/db";
import { events, likes, projectEvents, projectUpdates, projects, users } from "@/db/schema";
import { isAdmin } from "@/lib/admin";
import { listPeople } from "@/lib/people";
import { getTeam } from "@/lib/team";
import { plainTitle, themeOf } from "@/lib/themes";
import {
  addMember,
  delistProject,
  leaveProject,
  postUpdate,
  relistProject,
  removeMember,
} from "./actions";

function timeAgo(d: Date) {
  const s = Math.floor((Date.now() - d.getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

export default async function ProjectPage({
  params,
}: PageProps<"/projects/[slug]">) {
  const { slug } = await params;
  const { userId } = await auth();

  const project = await db.query.projects.findFirst({
    where: eq(projects.slug, slug),
  });
  if (!project) notFound();

  const [team, updates, eventLinks, heartRows] = await Promise.all([
    getTeam(project.id),
    db
      .select({ id: projectUpdates.id, body: projectUpdates.body, createdAt: projectUpdates.createdAt, author: users.name })
      .from(projectUpdates)
      .innerJoin(users, eq(projectUpdates.authorId, users.id))
      .where(eq(projectUpdates.projectId, project.id))
      .orderBy(desc(projectUpdates.createdAt)),
    db
      .select({
        slug: events.slug,
        title: events.title,
        pitchPhase: events.pitchPhase,
        themeName: events.themeName,
        themeBlurb: events.themeBlurb,
        sponsorName: events.sponsorName,
        sponsorUrl: events.sponsorUrl,
      })
      .from(projectEvents)
      .innerJoin(events, eq(projectEvents.eventId, events.id))
      .where(eq(projectEvents.projectId, project.id)),
    db.select({ userId: likes.userId }).from(likes).where(eq(likes.projectId, project.id)),
  ]);

  const admin = isAdmin(userId);
  const isLead = userId === project.launchLeadId;
  const isMember = !!userId && team.some((m) => m.id === userId);
  const canManage = isLead || admin;
  const hearts = heartRows.length;
  const event = eventLinks[0] ?? null;
  const sponsor = event ? themeOf(event)?.sponsor : undefined;

  if (project.status === "DELISTED" && !canManage && !isMember) notFound();

  const memberIds = new Set(team.map((m) => m.id));
  const addable = canManage ? (await listPeople()).filter((p) => !memberIds.has(p.id)) : [];

  return (
    <div className="flex min-h-screen flex-col bg-butter text-ink">
      <SiteHeader />
      <main className="mx-auto w-full max-w-2xl flex-1 px-[clamp(16px,4vw,56px)] py-12 sm:py-16">
        {project.status === "DELISTED" && (
          <div className="mb-6 flex flex-wrap items-center gap-3">
            <p className="rounded-2xl bg-peach px-4 py-2 font-mono text-xs uppercase tracking-[0.12em] text-peach-deep">
              delisted — only the team can see this
            </p>
            {canManage && (
              <form action={relistProject}>
                <input type="hidden" name="slug" value={slug} />
                <button type="submit" className="btn btn--ghost btn--xs">
                  relist
                </button>
              </form>
            )}
          </div>
        )}

        {project.thumbnailUrl ? (
          <Image
            src={project.thumbnailUrl}
            alt={project.title}
            width={768}
            height={512}
            className="mb-8 w-full rounded-2xl border border-ink-3 bg-cream object-cover"
          />
        ) : (
          canManage && (
            <Link href={`/projects/${slug}/edit`} className="btn btn--ghost btn--sm mb-8 inline-flex">
              add a cover image →
            </Link>
          )
        )}

        <div className="flex flex-wrap items-center gap-2">
          {event && (
            <Link href={`/events/${event.slug}`}>
              <Chip tone="ghost">
                {plainTitle(event.title)}
                {sponsor && ` x ${sponsor.name}`}
              </Chip>
            </Link>
          )}
          <Chip tone={hearts > 0 ? "yolk" : "ghost"}>♥ {hearts}</Chip>
          <Link href={event ? `/projects?sunday=${event.slug}` : "/projects"} className="ml-auto font-mono text-xs uppercase tracking-[0.15em] text-ink-2 hover:text-ink">
            all submissions →
          </Link>
        </div>
        <h1 className="mt-3 font-display text-[clamp(28px,5vw,48px)] font-medium leading-[1.1]">
          {project.title}
        </h1>
        <p className="mt-4 text-lg text-ink-2">{project.preview}</p>

        {project.demoVideoUrl && (
          <DemoVideo url={project.demoVideoUrl} title={project.title} className="mt-6 aspect-video w-full rounded-2xl border border-ink" />
        )}

        {!project.demoVideoUrl && (isMember || admin) && (
          <Link
            href={`/projects/${slug}/edit#demo`}
            className="mt-6 flex aspect-video w-full flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-ink bg-cream px-6 text-center transition-colors hover:bg-yolk/30"
          >
            <span className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-ink bg-yolk text-xl">▶</span>
            <span className="font-display text-[clamp(20px,3vw,28px)] font-medium">Add a short demo</span>
            <span className="max-w-sm text-sm text-ink-2">
              About a minute of {project.title} working, straight from your phone or laptop (up to {VIDEO_MAX_LABEL}).
            </span>
            <span className="hand rotate-[-4deg] text-xl">only your team sees this →</span>
          </Link>
        )}

        {project.description && (
          <p className="mt-6 whitespace-pre-wrap text-ink-2">
            {project.description}
          </p>
        )}

        <div className="mt-6 flex flex-wrap gap-3">
          {project.githubUrl && (
            <a href={project.githubUrl} target="_blank" rel="noreferrer" className="btn btn--ghost btn--sm">
              github →
            </a>
          )}
          {project.demoUrl && (
            <a href={project.demoUrl} target="_blank" rel="noreferrer" className="btn btn--sm">
              live demo →
            </a>
          )}
          {(isMember || admin) && (
            <Link href={`/projects/${slug}/edit`} className="btn btn--ghost btn--sm">
              edit project &amp; team
            </Link>
          )}
          {admin && project.status !== "DELISTED" && (
            <details className="group">
              <summary className="btn btn--ghost btn--sm btn--tomato cursor-pointer list-none [&::-webkit-details-marker]:hidden">
                <span className="group-open:hidden">delist…</span>
                <span className="hidden group-open:inline">keep it</span>
              </summary>
              <form action={delistProject} className="mt-3 flex flex-wrap items-center gap-3 rounded-2xl border border-tomato bg-cream p-3">
                <input type="hidden" name="slug" value={slug} />
                <span className="text-sm text-ink-2">Hide {project.title} from everyone but the team?</span>
                <button type="submit" className="btn btn--sm btn--tomato">
                  yes, delist
                </button>
              </form>
            </details>
          )}
        </div>

        <section className="mt-14">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 className="font-display text-xl font-medium">
              the team <span className="font-mono text-xs text-ink-2">({team.length})</span>
            </h2>
            {userId && !isMember && !admin && project.status !== "DELISTED" && (
              <p className="text-xs text-ink-2">On this team? Ask the lead to add you.</p>
            )}
            {isMember && !isLead && (
              <form action={leaveProject}>
                <input type="hidden" name="slug" value={slug} />
                <button type="submit" className="btn btn--ghost btn--xs">
                  leave team
                </button>
              </form>
            )}
          </div>
          {project.teamPhotoUrl && (
            <Image
              src={project.teamPhotoUrl}
              alt={`${project.title} — the team`}
              width={768}
              height={512}
              className="mt-4 w-full rounded-2xl border border-ink-3 bg-cream object-cover"
            />
          )}
          <div className="mt-4">
            <TeamList members={team}>
              {(m) =>
                canManage && m.role !== "LEAD" ? (
                  <form action={removeMember} className="ml-1 flex">
                    <input type="hidden" name="slug" value={slug} />
                    <input type="hidden" name="memberId" value={m.id} />
                    <button
                      type="submit"
                      aria-label={`remove ${m.name}`}
                      className="grid h-5 w-5 place-items-center rounded-full text-ink-2 hover:bg-butter hover:text-tomato"
                    >
                      ×
                    </button>
                  </form>
                ) : null
              }
            </TeamList>
          </div>
          {canManage && addable.length > 0 && (
            <form action={addMember} className="mt-4 flex flex-wrap items-center gap-2">
              <input type="hidden" name="slug" value={slug} />
              <select name="memberId" required className="field min-w-0 max-w-full flex-1 !py-2 text-sm sm:max-w-xs" defaultValue="">
                <option value="" disabled>
                  add a teammate…
                </option>
                {addable.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </select>
              <button type="submit" className="btn btn--ghost btn--sm">
                add
              </button>
            </form>
          )}
          {!userId && (
            <p className="mt-4 text-sm text-ink-2">Sign in to join this team.</p>
          )}
        </section>

        <section className="mt-14">
          <h2 className="font-display text-xl font-medium">devlog</h2>

          {isMember && (
            <form action={postUpdate} className="mt-4 flex flex-col gap-3">
              <input type="hidden" name="slug" value={slug} />
              <textarea
                name="body"
                required
                rows={3}
                maxLength={2000}
                placeholder="What happened today?"
                className="field"
              />
              <SubmitButton className="btn btn--sm self-start" pending="posting…">
                post update
              </SubmitButton>
            </form>
          )}

          {updates.length === 0 ? (
            <div className="mt-6">
              <EmptyState
                compact
                note={isMember ? "start here" : "nothing yet"}
                title={isMember ? "No entries yet. What happened today?" : "The log is empty so far."}
                body={
                  isMember
                    ? "Short is fine. What broke, what worked, what's next."
                    : "The team hasn't posted a build update yet. Check back after pizza."
                }
              />
            </div>
          ) : (
            <ol className="mt-6 space-y-5 border-l border-dashed border-ink-3 pl-5">
              {updates.map((u, i) => (
                <li key={u.id} className="relative">
                  <span
                    className={`absolute -left-[27px] top-1 block h-3.5 w-3 rounded-[50%_50%_50%_50%/60%_60%_40%_40%] border border-ink ${
                      i === 0 ? "bg-yolk" : "bg-lav"
                    }`}
                  />
                  <p className="font-mono text-xs uppercase tracking-[0.12em] text-ink-2">
                    {u.author} · {timeAgo(u.createdAt)}
                  </p>
                  <p className="mt-1 whitespace-pre-wrap">{u.body}</p>
                </li>
              ))}
            </ol>
          )}
        </section>
      </main>
    </div>
  );
}
