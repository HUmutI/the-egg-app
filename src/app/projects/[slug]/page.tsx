import { auth } from "@clerk/nextjs/server";
import { desc, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import Image from "next/image";
import { SiteHeader } from "@/components/site-header";
import { EmptyState } from "@/components/empty-state";
import { db } from "@/db";
import { projectUpdates, projects, users } from "@/db/schema";
import { delistProject, postUpdate, regenerateThumbnail, relistProject } from "./actions";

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

  const [lead, updates] = await Promise.all([
    db.query.users.findFirst({ where: eq(users.id, project.launchLeadId) }),
    db
      .select()
      .from(projectUpdates)
      .where(eq(projectUpdates.projectId, project.id))
      .orderBy(desc(projectUpdates.createdAt)),
  ]);

  const isLead = userId === project.launchLeadId;

  if (project.status === "DELISTED" && !isLead) notFound();

  return (
    <div className="flex min-h-screen flex-col bg-butter text-ink">
      <SiteHeader />
      <main className="mx-auto w-full max-w-2xl flex-1 px-[clamp(16px,4vw,56px)] py-16">
        {project.status === "DELISTED" && (
          <div className="mb-6 flex items-center gap-3">
            <p className="rounded-full bg-peach px-4 py-2 font-mono text-xs uppercase tracking-[0.12em] text-peach-deep">
              delisted — only you can see this
            </p>
            {isLead && (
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
            className="mb-8 w-full rounded-2xl border border-ink-3 object-cover"
          />
        ) : (
          isLead && (
            <form action={regenerateThumbnail} className="mb-8">
              <input type="hidden" name="slug" value={slug} />
              <button type="submit" className="btn btn--ghost btn--sm">
                generate a cover image →
              </button>
            </form>
          )
        )}

        <p className="font-mono text-xs uppercase tracking-[0.2em] text-ink-2">
          {lead?.name ?? "someone"}
        </p>
        <h1 className="mt-2 font-display text-[clamp(28px,5vw,48px)] font-medium leading-[1.1]">
          {project.title}
        </h1>
        <p className="mt-4 text-lg text-ink-2">{project.preview}</p>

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
          {isLead && project.thumbnailUrl && (
            <form action={regenerateThumbnail}>
              <input type="hidden" name="slug" value={slug} />
              <button type="submit" className="btn btn--ghost btn--sm">
                regenerate cover
              </button>
            </form>
          )}
          {isLead && project.status !== "DELISTED" && (
            <form action={delistProject}>
              <input type="hidden" name="slug" value={slug} />
              <button type="submit" className="btn btn--ghost btn--sm btn--tomato">
                delist
              </button>
            </form>
          )}
        </div>

        <section className="mt-16">
          <h2 className="font-display text-xl font-medium">devlog</h2>

          {isLead && (
            <form action={postUpdate} className="mt-4 flex flex-col gap-3">
              <input type="hidden" name="slug" value={slug} />
              <textarea
                name="body"
                required
                rows={3}
                placeholder="What happened today?"
                className="field"
              />
              <button type="submit" className="btn btn--sm self-start">
                post update
              </button>
            </form>
          )}

          {updates.length === 0 ? (
            <div className="mt-6">
              <EmptyState
                compact
                note={isLead ? "start here" : "nothing yet"}
                title={isLead ? "No entries yet. What happened today?" : "The log is empty so far."}
                body={
                  isLead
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
                    {timeAgo(u.createdAt)}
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
