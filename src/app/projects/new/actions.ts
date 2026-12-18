"use server";

import { auth } from "@clerk/nextjs/server";
import { and, eq, gte, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { projectEvents, projectParticipants, projects, users } from "@/db/schema";
import { getSubmissionEvent, submissionsOpen } from "@/lib/events";
import { ensureUser } from "@/lib/users";
import { videoUrl } from "@/lib/video";
import type { ActionResult } from "@/components/action-form";

function slugify(title: string) {
  const base = title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
  const suffix = Math.random().toString(36).slice(2, 7);
  return `${base || "project"}-${suffix}`;
}

/** Only URLs our own Blob store issued; anything else is dropped. */
function blobUrl(v: FormDataEntryValue | null) {
  const s = String(v ?? "").trim();
  return /^https:\/\/[a-z0-9-]+\.public\.blob\.vercel-storage\.com\//i.test(s) ? s : null;
}

/** An http(s) link or nothing; a bare "github.com/x" gets https:// in front. */
function cleanUrl(v: FormDataEntryValue | null) {
  const s = String(v ?? "").trim().slice(0, 300);
  if (!s) return null;
  const url = /^https?:\/\//i.test(s) ? s : `https://${s}`;
  try {
    return new URL(url).protocol.startsWith("http") ? url : null;
  } catch {
    return null;
  }
}

/**
 * Put a team's project up for the Sunday that's taking them. A refusal comes
 * back as a sentence for the form to show (components/action-form.tsx).
 */
export async function createProject(formData: FormData): Promise<ActionResult> {
  const { userId } = await auth.protect();

  const event = await getSubmissionEvent();
  if (!event || !submissionsOpen(event.pitchPhase)) {
    return { error: "Submissions aren't open right now. If they've just closed, ask a host: they can still let a late team in." };
  }

  await ensureUser();

  const title = String(formData.get("title") ?? "").trim().slice(0, 60);
  const preview = String(formData.get("preview") ?? "").trim().slice(0, 120);
  const description = String(formData.get("description") ?? "").trim().slice(0, 5000);
  const githubUrl = cleanUrl(formData.get("githubUrl"));
  const demoUrl = cleanUrl(formData.get("demoUrl"));

  if (!title || !preview) {
    return { error: "A project needs a name and a one-line pitch." };
  }

  // Double-click guard: the same lead submitting the same title to this
  // Sunday within ten minutes is a retry, not a second project.
  const recent = await db
    .select({ slug: projects.slug })
    .from(projects)
    .innerJoin(projectEvents, eq(projectEvents.projectId, projects.id))
    .where(
      and(
        eq(projects.launchLeadId, userId),
        eq(projectEvents.eventId, event.id),
        eq(projects.title, title),
        gte(projects.createdAt, new Date(Date.now() - 10 * 60 * 1000)),
      ),
    )
    .limit(1);
  if (recent[0]) redirect(`/projects/${recent[0].slug}`);

  const thumbnailUrl = blobUrl(formData.get("coverUrl"));
  const teamPhotoUrl = blobUrl(formData.get("teamPhotoUrl"));
  const demoVideoUrl = videoUrl(formData.get("demoVideoUrl"));

  // Only ids that actually exist in `users`, never the lead twice.
  const wanted = formData
    .getAll("members")
    .map(String)
    .filter((id) => id && id !== userId);
  const memberIds =
    wanted.length > 0
      ? (
          await db
            .select({ id: users.id })
            .from(users)
            .where(inArray(users.id, wanted))
        ).map((u) => u.id)
      : [];

  const slug = slugify(title);

  const [project] = await db
    .insert(projects)
    .values({
      slug,
      title,
      preview,
      description: description || null,
      githubUrl,
      demoUrl,
      thumbnailUrl,
      teamPhotoUrl,
      demoVideoUrl,
      launchLeadId: userId,
      // The pitchPhase gate above is the moderation step — only open
      // during the submission window — so projects publish immediately.
      // An admin can delist from the project page if needed.
      status: "APPROVED",
    })
    .returning();

  await db.insert(projectParticipants).values([
    { projectId: project.id, userId, role: "LEAD" as const },
    ...memberIds.map((id) => ({ projectId: project.id, userId: id, role: "BUILDER" as const })),
  ]);

  await db
    .insert(projectEvents)
    .values({ projectId: project.id, eventId: event.id });

  revalidatePath(`/events/${event.slug}`);
  revalidatePath("/projects");
  redirect(`/projects/${slug}`);
}
