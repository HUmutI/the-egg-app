import Link from "next/link";
import { auth } from "@clerk/nextjs/server";
import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { ImageShrink } from "@/components/image-shrink";
import { SiteHeader } from "@/components/site-header";
import { SubmitButton } from "@/components/submit-button";
import { db } from "@/db";
import { projects } from "@/db/schema";
import { isAdmin } from "@/lib/admin";
import { listPeople } from "@/lib/people";
import { getTeam } from "@/lib/team";
import { updateProject } from "../actions";

export default async function EditProject({ params }: PageProps<"/projects/[slug]/edit">) {
  const { slug } = await params;
  const { userId } = await auth.protect();

  const project = await db.query.projects.findFirst({ where: eq(projects.slug, slug) });
  if (!project) notFound();

  const team = await getTeam(project.id);
  const allowed = team.some((m) => m.id === userId) || isAdmin(userId);
  if (!allowed) notFound();

  const memberIds = new Set(team.map((m) => m.id));
  const people = (await listPeople()).filter((p) => p.id !== project.launchLeadId);
  const lead = team.find((m) => m.role === "LEAD");

  return (
    <div className="flex min-h-screen flex-col bg-butter text-ink">
      <SiteHeader />
      <main className="mx-auto w-full max-w-xl flex-1 px-[clamp(16px,4vw,56px)] py-16">
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-ink-2">edit</p>
        <h1 className="mt-3 font-display text-[clamp(28px,5vw,44px)] font-medium leading-[1.1]">
          {project.title}
        </h1>

        <ImageShrink formId="edit-project" />
        <form id="edit-project" action={updateProject} className="mt-10 flex flex-col gap-6">
          <input type="hidden" name="slug" value={slug} />

          <label className="flex flex-col gap-2">
            <span className="font-mono text-xs uppercase tracking-wide text-ink-2">project / team name</span>
            <input name="title" required maxLength={60} defaultValue={project.title} className="field" />
          </label>

          <label className="flex flex-col gap-2">
            <span className="font-mono text-xs uppercase tracking-wide text-ink-2">one-line pitch</span>
            <input name="preview" required maxLength={120} defaultValue={project.preview} className="field" />
          </label>

          <label className="flex flex-col gap-2">
            <span className="font-mono text-xs uppercase tracking-wide text-ink-2">description</span>
            <textarea name="description" rows={6} defaultValue={project.description ?? ""} className="field" />
          </label>

          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            <label className="flex flex-col gap-2">
              <span className="font-mono text-xs uppercase tracking-wide text-ink-2">github</span>
              <input name="githubUrl" type="url" defaultValue={project.githubUrl ?? ""} placeholder="https://github.com/…" className="field" />
            </label>
            <label className="flex flex-col gap-2">
              <span className="font-mono text-xs uppercase tracking-wide text-ink-2">
                demo / link <span className="normal-case tracking-normal">(optional)</span>
              </span>
              <input name="demoUrl" type="url" defaultValue={project.demoUrl ?? ""} placeholder="https://…" className="field" />
              <span className="text-xs text-ink-2">
                If your project is live somewhere — a deployed app, a video, a Figma — drop the link here.
              </span>
            </label>
          </div>

          <label className="flex flex-col gap-2">
            <span className="font-mono text-xs uppercase tracking-wide text-ink-2">
              {project.thumbnailUrl ? "replace cover" : "cover"}{" "}
              <span className="normal-case tracking-normal">(screenshot, photo — under 4MB)</span>
            </span>
            <input
              name="cover"
              type="file"
              accept="image/*"
              className="field file:mr-3 file:rounded-full file:border file:border-ink file:bg-cream file:px-3 file:py-1 file:font-mono file:text-xs"
            />
          </label>

          <label className="flex flex-col gap-2">
            <span className="font-mono text-xs uppercase tracking-wide text-ink-2">
              {project.teamPhotoUrl ? "replace team photo" : "team photo"}{" "}
              <span className="normal-case tracking-normal">(optional, under 4MB)</span>
            </span>
            <input
              name="teamPhoto"
              type="file"
              accept="image/*"
              className="field file:mr-3 file:rounded-full file:border file:border-ink file:bg-cream file:px-3 file:py-1 file:font-mono file:text-xs"
            />
          </label>

          <fieldset className="flex flex-col gap-2">
            <legend className="font-mono text-xs uppercase tracking-wide text-ink-2">
              teammates <span className="normal-case tracking-normal">(tick everyone on the team{lead ? `; ${lead.name} is the lead` : ""})</span>
            </legend>
            <input type="hidden" name="syncMembers" value="1" />
            {people.length === 0 ? (
              <p className="text-sm text-ink-2">Nobody else has an account yet.</p>
            ) : (
              <div className="grid max-h-72 grid-cols-1 gap-1 overflow-y-auto rounded-2xl border border-ink-3 bg-cream p-3 sm:grid-cols-2">
                {people.map((p) => (
                  <label key={p.id} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-butter">
                    <input type="checkbox" name="members" value={p.id} defaultChecked={memberIds.has(p.id)} className="accent-ink" />
                    <span className="truncate">{p.name}</span>
                    {p.username && <span className="truncate font-mono text-[11px] text-ink-2">@{p.username}</span>}
                  </label>
                ))}
              </div>
            )}
            <p className="text-xs text-ink-2">Missing someone? They can also open this project and tap &ldquo;I&rsquo;m on this team&rdquo; themselves.</p>
          </fieldset>

          <div className="mt-4 flex flex-wrap gap-3">
            <SubmitButton className="btn" pending="saving…">
              save →
            </SubmitButton>
            <Link href={`/projects/${slug}`} className="btn btn--ghost">
              cancel
            </Link>
          </div>
        </form>
      </main>
    </div>
  );
}
