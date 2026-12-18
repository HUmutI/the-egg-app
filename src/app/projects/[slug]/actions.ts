"use server";

import { auth } from "@clerk/nextjs/server";
import { and, eq, inArray, notInArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { projectEvents, events, projectParticipants, projects, projectUpdates, users } from "@/db/schema";
import { isAdmin } from "@/lib/admin";
import { videoUrl } from "@/lib/video";
import type { ActionResult } from "@/components/action-form";

async function loadProject(slug: string) {
  if (!slug) return null;
  return db.query.projects.findFirst({ where: eq(projects.slug, slug) });
}

async function isMember(projectId: string, userId: string) {
  const row = await db.query.projectParticipants.findFirst({
    where: and(eq(projectParticipants.projectId, projectId), eq(projectParticipants.userId, userId)),
  });
  return !!row;
}

async function revalidateProject(projectId: string, slug: string) {
  revalidatePath(`/projects/${slug}`);
  revalidatePath("/projects");
  const links = await db
    .select({ slug: events.slug })
    .from(projectEvents)
    .innerJoin(events, eq(projectEvents.eventId, events.id))
    .where(eq(projectEvents.projectId, projectId));
  for (const l of links) revalidatePath(`/events/${l.slug}`);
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

export async function postUpdate(formData: FormData) {
  const { userId } = await auth.protect();

  const slug = String(formData.get("slug") ?? "");
  const body = String(formData.get("body") ?? "").trim().slice(0, 2000);
  if (!body) return;

  const project = await loadProject(slug);
  if (!project) return;
  if (!(await isMember(project.id, userId))) throw new Error("Only the team can post updates");

  await db.insert(projectUpdates).values({ projectId: project.id, authorId: userId, body });
  revalidatePath(`/projects/${slug}`);
}

/** Save the edit form. A refusal comes back as a sentence for the form to show. */
export async function updateProject(formData: FormData): Promise<ActionResult> {
  const { userId } = await auth.protect();

  const slug = String(formData.get("slug") ?? "");
  const project = await loadProject(slug);
  if (!project) return { error: "That project isn't there any more." };
  if (!(await isMember(project.id, userId)) && !isAdmin(userId)) {
    return { error: "Only the team can edit this project." };
  }

  const title = String(formData.get("title") ?? "").trim().slice(0, 60);
  const preview = String(formData.get("preview") ?? "").trim().slice(0, 120);
  const description = String(formData.get("description") ?? "").trim().slice(0, 5000);
  if (!title || !preview) return { error: "A project needs a name and a one-line pitch." };

  const cover = blobUrl(formData.get("coverUrl"));
  const teamPhoto = blobUrl(formData.get("teamPhotoUrl"));
  const video = videoUrl(formData.get("demoVideoUrl"));

  await db
    .update(projects)
    .set({
      title,
      preview,
      description: description || null,
      githubUrl: cleanUrl(formData.get("githubUrl")),
      demoUrl: cleanUrl(formData.get("demoUrl")),
      ...(cover ? { thumbnailUrl: cover, thumbnailPrompt: null } : {}),
      ...(teamPhoto ? { teamPhotoUrl: teamPhoto } : {}),
      ...(video ? { demoVideoUrl: video } : {}),
      updatedAt: new Date(),
    })
    .where(eq(projects.id, project.id));

  // The edit form carries the whole roster: checked = on the team. The lead
  // always stays. Only ids that exist in `users` are added.
  const canManageTeam = userId === project.launchLeadId || isAdmin(userId);
  if (canManageTeam && formData.get("syncMembers") === "1") {
    const wanted = new Set(
      formData.getAll("members").map(String).filter((id) => id && id !== project.launchLeadId),
    );
    const valid =
      wanted.size > 0
        ? (await db.select({ id: users.id }).from(users).where(inArray(users.id, [...wanted]))).map((u) => u.id)
        : [];
    const keep = [project.launchLeadId, ...valid];

    await db
      .delete(projectParticipants)
      .where(and(eq(projectParticipants.projectId, project.id), notInArray(projectParticipants.userId, keep)));
    if (valid.length > 0) {
      await db
        .insert(projectParticipants)
        .values(valid.map((id) => ({ projectId: project.id, userId: id, role: "BUILDER" as const })))
        .onConflictDoNothing();
    }
  }

  await revalidateProject(project.id, slug);
  redirect(`/projects/${slug}`);
}

export async function leaveProject(formData: FormData) {
  const { userId } = await auth.protect();

  const slug = String(formData.get("slug") ?? "");
  const project = await loadProject(slug);
  if (!project) return;
  if (project.launchLeadId === userId) throw new Error("The lead can't leave — ask an admin to take the project down");

  await db
    .delete(projectParticipants)
    .where(and(eq(projectParticipants.projectId, project.id), eq(projectParticipants.userId, userId)));

  await revalidateProject(project.id, slug);
}

export async function addMember(formData: FormData) {
  const { userId } = await auth.protect();

  const slug = String(formData.get("slug") ?? "");
  const memberId = String(formData.get("memberId") ?? "");
  const project = await loadProject(slug);
  if (!project || !memberId) return;
  if (project.launchLeadId !== userId && !isAdmin(userId)) throw new Error("Only the lead can add teammates");

  const exists = await db.query.users.findFirst({ where: eq(users.id, memberId) });
  if (!exists) return;

  await db
    .insert(projectParticipants)
    .values({ projectId: project.id, userId: memberId, role: "BUILDER" })
    .onConflictDoNothing();

  await revalidateProject(project.id, slug);
}

export async function removeMember(formData: FormData) {
  const { userId } = await auth.protect();

  const slug = String(formData.get("slug") ?? "");
  const memberId = String(formData.get("memberId") ?? "");
  const project = await loadProject(slug);
  if (!project || !memberId) return;
  if (project.launchLeadId !== userId && !isAdmin(userId)) throw new Error("Only the lead can remove teammates");
  if (memberId === project.launchLeadId) return;

  await db
    .delete(projectParticipants)
    .where(and(eq(projectParticipants.projectId, project.id), eq(projectParticipants.userId, memberId)));

  await revalidateProject(project.id, slug);
}

export async function delistProject(formData: FormData) {
  const { userId } = await auth.protect();

  const slug = String(formData.get("slug") ?? "");
  const project = await loadProject(slug);
  if (!project) return;
  // Admin-only for now: a stray tap by a lead hid a live submission.
  if (!isAdmin(userId)) {
    throw new Error("Only an admin can delist a project");
  }

  await db.update(projects).set({ status: "DELISTED" }).where(eq(projects.id, project.id));
  await revalidateProject(project.id, slug);
  redirect(`/projects/${slug}`);
}

export async function relistProject(formData: FormData) {
  const { userId } = await auth.protect();

  const slug = String(formData.get("slug") ?? "");
  const project = await loadProject(slug);
  if (!project) return;
  if (project.launchLeadId !== userId && !isAdmin(userId)) {
    throw new Error("Only the launch lead can relist this project");
  }

  await db.update(projects).set({ status: "APPROVED" }).where(eq(projects.id, project.id));
  await revalidateProject(project.id, slug);
}
