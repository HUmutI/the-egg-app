import Link from "next/link";
import { auth } from "@clerk/nextjs/server";
import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { ProjectFields } from "@/components/project-fields";
import { SiteHeader } from "@/components/site-header";
import { SubmitButton } from "@/components/submit-button";
import { TeamPicker } from "@/components/team-picker";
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
  // Only the lead (or an admin) changes who's on the team; teammates edit the rest.
  const canManageTeam = userId === project.launchLeadId || isAdmin(userId);

  return (
    <div className="flex min-h-screen flex-col bg-butter text-ink">
      <SiteHeader />
      <main className="mx-auto w-full max-w-xl flex-1 px-[clamp(16px,4vw,56px)] py-12 sm:py-16">
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-ink-2">edit</p>
        <h1 className="mt-3 font-display text-[clamp(28px,5vw,44px)] font-medium leading-[1.1]">
          {project.title}
        </h1>

        <ActionForm id="edit-project" action={updateProject} className="mt-10 flex flex-col gap-8">
          <input type="hidden" name="slug" value={slug} />
          <ProjectFields
            project={project}
            video
            team={
              canManageTeam ? (
                <fieldset className="flex flex-col gap-2">
                  <legend className="font-mono text-xs uppercase tracking-wide text-ink-2">
                    teammates <span className="normal-case tracking-normal">(tick everyone on the team{lead ? `; ${lead.name} is the lead` : ""})</span>
                  </legend>
                  <input type="hidden" name="syncMembers" value="1" />
                  {people.length === 0 ? (
                    <p className="text-sm text-ink-2">Nobody else has an account yet.</p>
                  ) : (
                    <TeamPicker people={people} checked={[...memberIds]} lead={lead?.name ?? "the lead"} />
                  )}
                </fieldset>
              ) : (
                <p className="text-sm text-ink-2">Team changes go through {lead?.name ?? "the lead"}.</p>
              )
            }
          />

          <div className="flex flex-wrap gap-3 border-t border-ink pt-6">
            <SubmitButton className="btn" pending="saving…">
              save →
            </SubmitButton>
            <Link href={`/projects/${slug}`} className="btn btn--ghost">
              cancel
            </Link>
          </div>
        </ActionForm>
      </main>
    </div>
  );
}
