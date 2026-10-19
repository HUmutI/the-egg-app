"use server";

import { auth } from "@clerk/nextjs/server";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { events, likes, projects } from "@/db/schema";

export async function toggleLike(formData: FormData) {
  const { userId } = await auth.protect();

  const projectSlug = String(formData.get("projectSlug") ?? "");
  const eventSlug = String(formData.get("eventSlug") ?? "");
  if (!projectSlug) return;

  const project = await db.query.projects.findFirst({
    where: eq(projects.slug, projectSlug),
  });
  if (!project) return;

  const existing = await db.query.likes.findFirst({
    where: and(eq(likes.projectId, project.id), eq(likes.userId, userId)),
  });

  if (existing) {
    await db
      .delete(likes)
      .where(and(eq(likes.projectId, project.id), eq(likes.userId, userId)));
  } else {
    await db.insert(likes).values({ projectId: project.id, userId });
  }

  revalidatePath(`/events/${eventSlug}`);
}
