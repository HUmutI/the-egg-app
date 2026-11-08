"use server";

import { auth } from "@clerk/nextjs/server";
import { inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { projectEvents, projectParticipants, projects, users } from "@/db/schema";
import { getCurrentEvent } from "@/lib/events";
import { uploadCover, uploadTeamPhoto } from "@/lib/upload";
import { ensureUser } from "@/lib/users";

function slugify(title: string) {
  const base = title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
  const suffix = Math.random().toString(36).slice(2, 7);
  return `${base || "project"}-${suffix}`;
}

function cleanUrl(v: FormDataEntryValue | null) {
  const s = String(v ?? "").trim();
  if (!s) return null;
  return /^https?:\/\//i.test(s) ? s : `https://${s}`;
}

export async function createProject(formData: FormData) {
  const { userId } = await auth.protect();

  const event = await getCurrentEvent();
  if (!event || event.pitchPhase !== "SUBMISSIONS_OPEN") {
    throw new Error("Submissions aren't open yet — they open on the day, near the end of the event.");
  }

  await ensureUser();

  const title = String(formData.get("title") ?? "").trim();
  const preview = String(formData.get("preview") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const githubUrl = cleanUrl(formData.get("githubUrl"));
  const demoUrl = cleanUrl(formData.get("demoUrl"));

  if (!title || !preview) {
    throw new Error("Title and a short description are required");
  }

  const [thumbnailUrl, teamPhotoUrl] = await Promise.all([
    uploadCover(formData.get("cover")),
    uploadTeamPhoto(formData.get("teamPhoto")),
  ]);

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
      launchLeadId: userId,
      // The pitchPhase gate above is the moderation step — only open
      // during the submission window — so projects publish immediately.
      // The launch lead can self-delist from the project page if needed.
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
