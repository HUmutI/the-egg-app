"use server";

import { auth } from "@clerk/nextjs/server";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { projects, projectUpdates } from "@/db/schema";
import { generateProjectThumbnail } from "@/lib/thumbnail";

export async function postUpdate(formData: FormData) {
  const { userId } = await auth.protect();

  const slug = String(formData.get("slug") ?? "");
  const body = String(formData.get("body") ?? "").trim();
  if (!body || !slug) return;

  const project = await db.query.projects.findFirst({
    where: eq(projects.slug, slug),
  });
  if (!project) return;
  if (project.launchLeadId !== userId) throw new Error("Only the launch lead can post updates");

  await db.insert(projectUpdates).values({
    projectId: project.id,
    authorId: userId,
    body,
  });

  revalidatePath(`/projects/${slug}`);
}

export async function regenerateThumbnail(formData: FormData) {
  const { userId } = await auth.protect();

  const slug = String(formData.get("slug") ?? "");
  const project = await db.query.projects.findFirst({
    where: eq(projects.slug, slug),
  });
  if (!project) return;
  if (project.launchLeadId !== userId) {
    throw new Error("Only the launch lead can regenerate the thumbnail");
  }

  const { url, prompt } = await generateProjectThumbnail({
    title: project.title,
    preview: project.preview,
    description: project.description,
  });

  await db
    .update(projects)
    .set({ thumbnailUrl: url, thumbnailPrompt: prompt })
    .where(eq(projects.id, project.id));

  revalidatePath(`/projects/${slug}`);
}

export async function delistProject(formData: FormData) {
  const { userId } = await auth.protect();

  const slug = String(formData.get("slug") ?? "");
  const project = await db.query.projects.findFirst({
    where: eq(projects.slug, slug),
  });
  if (!project) return;
  if (project.launchLeadId !== userId) {
    throw new Error("Only the launch lead can delist this project");
  }

  await db
    .update(projects)
    .set({ status: "DELISTED" })
    .where(eq(projects.id, project.id));

  revalidatePath(`/projects/${slug}`);
  revalidatePath("/projects");
  redirect(`/projects/${slug}`);
}

export async function relistProject(formData: FormData) {
  const { userId } = await auth.protect();

  const slug = String(formData.get("slug") ?? "");
  const project = await db.query.projects.findFirst({
    where: eq(projects.slug, slug),
  });
  if (!project) return;
  if (project.launchLeadId !== userId) {
    throw new Error("Only the launch lead can relist this project");
  }

  await db
    .update(projects)
    .set({ status: "APPROVED" })
    .where(eq(projects.id, project.id));

  revalidatePath(`/projects/${slug}`);
  revalidatePath("/projects");
}
