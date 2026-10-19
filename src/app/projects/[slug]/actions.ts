"use server";

import { auth } from "@clerk/nextjs/server";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { projects, projectUpdates } from "@/db/schema";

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
